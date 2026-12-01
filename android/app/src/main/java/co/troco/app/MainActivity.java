package co.troco.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.media.AudioAttributes;
import android.media.AudioPlaybackConfiguration;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import android.net.Uri;
import android.app.SearchManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.content.ComponentName;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.view.KeyEvent;
import android.webkit.WebResourceRequest;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Scanner;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.net.Inet4Address;
import java.net.InetSocketAddress;
import java.net.Socket;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;

/**
 * Troco como app de Android: una pantalla completa con la página de Troco adentro.
 * La página recibe del sistema lo que Chrome no le deja usar bien:
 *  - reconocimiento de voz de Android (escucha sin tocar, sin "bip"),
 *  - todas las voces del sistema (masculinas incluidas), sin exigir un toque para hablar,
 *  - pantalla siempre encendida mientras está abierta.
 * La página se actualiza sola: la app solo la carga desde internet.
 */
public class MainActivity extends Activity {
    static final String URL = "https://cristianesc02.github.io/Prueba/";
    static final int PEDIR_MIC = 1;
    static final int PEDIR_GOOGLE = 2;
    static volatile boolean enPantalla = false; // si está en pantalla, la página maneja las alarmas
    // El puente HTTP (para lo que no deja llamar desde la página, como Notion) solo habla con estos servidores.
    static final String[] HOSTS_PERMITIDOS = {"api.notion.com"};
    private String idGooglePendiente;
    private String enlaceSpotify; // troco://spotify?code=… que llega de Chrome al conectar Spotify

    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private SpeechRecognizer reconocedor;
    private int idEscucha = 0;
    private TextToSpeech tts;
    private boolean ttsListo = false;
    private AudioManager audio;
    private boolean silenciado = false;
    private PermissionRequest pedidoPendiente;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        audio = (AudioManager) getSystemService(AUDIO_SERVICE);

        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        setContentView(web);
        pantallaCompleta();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // puede hablar sin que lo toques
        s.setUserAgentString(s.getUserAgentString() + " TrocoApp/1");

        web.addJavascriptInterface(new Puente(), "TrocoNativo");
        web.setWebViewClient(new WebViewClient() {
            // Solo la página de Troco abre adentro (ella tiene el puente). Todo lo demás va al navegador.
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.startsWith(URL)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                } catch (Exception ignored) {
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest req) {
                // Micrófono para la página (modo Gemini). Solo para la página de Troco.
                ui.post(() -> {
                    if (req.getOrigin() == null || !URL.startsWith(req.getOrigin().toString().replaceAll("/$", ""))) {
                        req.deny();
                        return;
                    }
                    if (tieneMic()) req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    else {
                        pedidoPendiente = req;
                        pedirMic();
                    }
                });
            }
        });

        tts = new TextToSpeech(this, estado -> {
            ttsListo = estado == TextToSpeech.SUCCESS;
            if (ttsListo) {
                tts.setLanguage(new Locale("es", "US"));
                // La voz de Troco es "asistente", no "música": así se distingue cuándo Spotify de verdad está sonando.
                tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { evento("voz", id, "start", null); }
                    @Override public void onDone(String id) { evento("voz", id, "end", null); }
                    @Override public void onError(String id) { evento("voz", id, "error", "synthesis-failed"); }
                    @Override public void onRangeStart(String id, int ini, int fin, int frame) { evento("voz", id, "boundary", null); }
                });
                evento("voz", "", "voces", null);
            }
        });

        AlarmReceiver.crearCanal(this);
        List<String> faltan = new ArrayList<>();
        if (!tieneMic()) faltan.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            faltan.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!faltan.isEmpty()) requestPermissions(faltan.toArray(new String[0]), PEDIR_MIC);
        web.loadUrl(URL);
        recibirEnlace(getIntent());
    }

    // ---------- Encontrar el Mac en la Wi-Fi (sin escribir la dirección) ----------
    // 1) Bonjour: el agente del Mac se anuncia como _troco._tcp. 2) Si el router no deja, barre la red buscando el puerto 7777.
    private void buscarMac(String id) {
        final AtomicBoolean listo = new AtomicBoolean(false);
        WifiManager.MulticastLock candado = null;
        NsdManager nsd = null;
        NsdManager.DiscoveryListener oyente = null;
        try {
            WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
            candado = wifi.createMulticastLock("troco");
            candado.setReferenceCounted(false);
            candado.acquire();
            final NsdManager n = (NsdManager) getSystemService(NSD_SERVICE);
            nsd = n;
            oyente = new NsdManager.DiscoveryListener() {
                @Override public void onStartDiscoveryFailed(String t, int e) { }
                @Override public void onStopDiscoveryFailed(String t, int e) { }
                @Override public void onDiscoveryStarted(String t) { }
                @Override public void onDiscoveryStopped(String t) { }
                @Override public void onServiceLost(NsdServiceInfo s) { }
                @Override public void onServiceFound(NsdServiceInfo s) {
                    try {
                        n.resolveService(s, new NsdManager.ResolveListener() {
                            @Override public void onResolveFailed(NsdServiceInfo s, int e) { }
                            @Override public void onServiceResolved(NsdServiceInfo r) {
                                if (r.getHost() instanceof Inet4Address && listo.compareAndSet(false, true))
                                    evento("mac", id, "encontrado", r.getHost().getHostAddress() + ":" + r.getPort());
                            }
                        });
                    } catch (Exception ignored) {
                    }
                }
            };
            n.discoverServices("_troco._tcp", NsdManager.PROTOCOL_DNS_SD, oyente);
            Thread.sleep(4000);
        } catch (Exception ignored) {
        }
        if (!listo.get()) barrerRed(id, listo);
        try {
            if (nsd != null && oyente != null) nsd.stopServiceDiscovery(oyente);
        } catch (Exception ignored) {
        }
        if (candado != null) candado.release();
        if (!listo.get()) evento("mac", id, "error", "No encontré el Mac en la Wi-Fi");
    }

    private void barrerRed(String id, AtomicBoolean listo) {
        String base = null;
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            LinkProperties lp = cm.getLinkProperties(cm.getActiveNetwork());
            if (lp != null) for (LinkAddress la : lp.getLinkAddresses()) {
                if (!(la.getAddress() instanceof Inet4Address) || la.getAddress().isLoopbackAddress()) continue;
                String ip = la.getAddress().getHostAddress();
                if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.matches("172\\.(1[6-9]|2\\d|3[01])\\..*"))
                    base = ip.substring(0, ip.lastIndexOf('.') + 1);
            }
        } catch (Exception ignored) {
        }
        if (base == null) return;
        ExecutorService hilos = Executors.newFixedThreadPool(32);
        for (int i = 1; i < 255; i++) {
            final String ip = base + i;
            hilos.submit(() -> {
                if (listo.get()) return;
                try (Socket so = new Socket()) {
                    so.connect(new InetSocketAddress(ip, 7777), 400);
                } catch (Exception e) {
                    return;
                }
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL("http://" + ip + ":7777/hola").openConnection();
                    c.setConnectTimeout(1500);
                    c.setReadTimeout(1500);
                    if (c.getResponseCode() != 200) return;
                    try (Scanner sc = new Scanner(c.getInputStream(), "UTF-8").useDelimiter("\\A")) {
                        if (sc.hasNext() && sc.next().contains("\"troco\"") && listo.compareAndSet(false, true))
                            evento("mac", id, "encontrado", ip + ":7777");
                    }
                } catch (Exception ignored) {
                } finally {
                    if (c != null) c.disconnect();
                }
            });
        }
        hilos.shutdown();
        try {
            hilos.awaitTermination(15, TimeUnit.SECONDS);
        } catch (InterruptedException ignored) {
        }
    }

    // Spotify devuelve el inicio de sesión a troco://spotify?code=… (vía spotify.html en Chrome).
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        recibirEnlace(i);
    }

    private void recibirEnlace(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"troco".equals(u.getScheme()) || !"spotify".equals(u.getHost())) return;
        enlaceSpotify = u.toString();
        evento("spotify", "", "codigo", enlaceSpotify);
    }

    // ---------- Permisos ----------
    private boolean tieneMic() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void pedirMic() {
        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, PEDIR_MIC);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != PEDIR_MIC) return;
        boolean ok = tieneMic();
        if (pedidoPendiente != null) {
            if (ok) pedidoPendiente.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pedidoPendiente.deny();
            pedidoPendiente = null;
        }
    }

    // ---------- Google (Gmail, Calendar, Drive) ----------
    private void pedirGoogle(String id, String scopesJson) {
        try {
            JSONArray a = new JSONArray(scopesJson);
            List<Scope> scopes = new ArrayList<>();
            for (int i = 0; i < a.length(); i++) scopes.add(new Scope(a.getString(i)));
            AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(scopes).build();
            Identity.getAuthorizationClient(this).authorize(req)
                .addOnSuccessListener(r -> {
                    if (r.hasResolution() && r.getPendingIntent() != null) {
                        idGooglePendiente = id;
                        try {
                            startIntentSenderForResult(r.getPendingIntent().getIntentSender(), PEDIR_GOOGLE, null, 0, 0, 0);
                        } catch (Exception e) {
                            evento("google", id, "error", String.valueOf(e.getMessage()));
                        }
                    } else evento("google", id, "token", r.getAccessToken());
                })
                .addOnFailureListener(e -> evento("google", id, "error", String.valueOf(e.getMessage())));
        } catch (Exception e) {
            evento("google", id, "error", String.valueOf(e.getMessage()));
        }
    }

    @Override
    protected void onActivityResult(int code, int res, Intent data) {
        super.onActivityResult(code, res, data);
        if (code != PEDIR_GOOGLE || idGooglePendiente == null) return;
        String id = idGooglePendiente;
        idGooglePendiente = null;
        try {
            AuthorizationResult r = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data);
            evento("google", id, "token", r.getAccessToken());
        } catch (Exception e) {
            evento("google", id, "error", res == RESULT_CANCELED ? "cancelado" : String.valueOf(e.getMessage()));
        }
    }

    // ---------- HTTP para servicios que no dejan llamar desde la página (Notion) ----------
    private void http(String id, String metodo, String url, String encabezados, String cuerpo) {
        new Thread(() -> {
            HttpURLConnection con = null;
            try {
                URL u = new URL(url);
                boolean permitido = "https".equals(u.getProtocol());
                boolean host = false;
                for (String h : HOSTS_PERMITIDOS) host |= h.equals(u.getHost());
                if (!permitido || !host) throw new SecurityException("Servidor no permitido");
                con = (HttpURLConnection) u.openConnection();
                con.setRequestMethod("PATCH".equals(metodo) ? "POST" : metodo);
                if ("PATCH".equals(metodo)) con.setRequestProperty("X-HTTP-Method-Override", "PATCH");
                con.setConnectTimeout(15000);
                con.setReadTimeout(20000);
                JSONObject h = new JSONObject(encabezados == null || encabezados.isEmpty() ? "{}" : encabezados);
                for (Iterator<String> it = h.keys(); it.hasNext(); ) {
                    String k = it.next();
                    con.setRequestProperty(k, h.getString(k));
                }
                if (cuerpo != null && !cuerpo.isEmpty()) {
                    con.setDoOutput(true);
                    try (OutputStream os = con.getOutputStream()) {
                        os.write(cuerpo.getBytes("UTF-8"));
                    }
                }
                int codigo = con.getResponseCode();
                InputStream in = codigo < 400 ? con.getInputStream() : con.getErrorStream();
                String txt = "";
                if (in != null) try (Scanner sc = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
                    txt = sc.hasNext() ? sc.next() : "";
                }
                JSONObject r = new JSONObject().put("status", codigo).put("body", txt);
                evento("http", id, "respuesta", r.toString());
            } catch (Exception e) {
                evento("http", id, "error", String.valueOf(e.getMessage()));
            } finally {
                if (con != null) con.disconnect();
            }
        }).start();
    }

    // ---------- Música (Spotify u otra app de música) ----------
    static final String SPOTIFY = "com.spotify.music";

    private boolean instalada(String paquete) {
        try {
            getPackageManager().getPackageInfo(paquete, 0);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Pide a Spotify (o la app de música) que busque y reproduzca, como hace el Asistente de Google. */
    private String reproducir(String consulta, String tipo) {
        Intent i = new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH);
        String q = consulta == null ? "" : consulta;
        i.putExtra(SearchManager.QUERY, q);
        String foco = "vnd.android.cursor.item/*";
        if ("artista".equals(tipo)) { foco = MediaStore.Audio.Artists.ENTRY_CONTENT_TYPE; i.putExtra(MediaStore.EXTRA_MEDIA_ARTIST, q); }
        else if ("album".equals(tipo)) { foco = MediaStore.Audio.Albums.ENTRY_CONTENT_TYPE; i.putExtra(MediaStore.EXTRA_MEDIA_ALBUM, q); }
        else if ("cancion".equals(tipo)) { foco = "vnd.android.cursor.item/audio"; i.putExtra(MediaStore.EXTRA_MEDIA_TITLE, q); }
        else if ("playlist".equals(tipo)) { foco = MediaStore.Audio.Playlists.ENTRY_CONTENT_TYPE; i.putExtra("android.intent.extra.playlist", q); }
        else if ("genero".equals(tipo)) { foco = MediaStore.Audio.Genres.ENTRY_CONTENT_TYPE; i.putExtra("android.intent.extra.genre", q); }
        if (!q.isEmpty()) i.putExtra(MediaStore.EXTRA_MEDIA_FOCUS, foco);
        if (instalada(SPOTIFY)) i.setPackage(SPOTIFY);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(i);
            return instalada(SPOTIFY) ? "spotify" : "otra";
        } catch (Exception e) {
            return "ninguna";
        }
    }

    private String buscarEnSpotify(String q) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:" + Uri.encode(q)));
            if (instalada(SPOTIFY)) i.setPackage(SPOTIFY);
            else i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://open.spotify.com/search/" + Uri.encode(q)));
            startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return "ok";
        } catch (Exception e) {
            return "ninguna";
        }
    }

    // ----- Control de Spotify por su sesión de música (como relojes y carros), sin abrirlo -----
    // Google Play Protect bloquea apps instaladas por fuera de la tienda que piden "acceso a notificaciones",
    // así que Troco no lo usa: la música va por la búsqueda de Android + teclas multimedia.
    boolean accesoMusica() {
        return false;
    }

    private MediaController controlSpotify() {
        if (!accesoMusica()) return null;
        try {
            MediaSessionManager msm = (MediaSessionManager) getSystemService(MEDIA_SESSION_SERVICE);
            for (MediaController c : msm.getActiveSessions(null))
                if (SPOTIFY.equals(c.getPackageName())) return c;
        } catch (Exception ignored) {
        }
        return null;
    }

    private Bundle extrasBusqueda(String q, String tipo) {
        Bundle b = new Bundle();
        if ("artista".equals(tipo)) { b.putString(MediaStore.EXTRA_MEDIA_FOCUS, MediaStore.Audio.Artists.ENTRY_CONTENT_TYPE); b.putString(MediaStore.EXTRA_MEDIA_ARTIST, q); }
        else if ("album".equals(tipo)) { b.putString(MediaStore.EXTRA_MEDIA_FOCUS, MediaStore.Audio.Albums.ENTRY_CONTENT_TYPE); b.putString(MediaStore.EXTRA_MEDIA_ALBUM, q); }
        else if ("cancion".equals(tipo)) { b.putString(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/audio"); b.putString(MediaStore.EXTRA_MEDIA_TITLE, q); }
        else if ("playlist".equals(tipo)) { b.putString(MediaStore.EXTRA_MEDIA_FOCUS, MediaStore.Audio.Playlists.ENTRY_CONTENT_TYPE); b.putString("android.intent.extra.playlist", q); }
        return b;
    }

    /** Reproduce con la sesión de Spotify. Si Spotify no está abierto, lo abre, espera su sesión y vuelve a Troco. */
    private boolean reproducirPorSesion(String q, String tipo, boolean volver) {
        if (!accesoMusica() || !instalada(SPOTIFY)) return false;
        MediaController c = controlSpotify();
        if (c == null) {
            try {
                Intent li = getPackageManager().getLaunchIntentForPackage(SPOTIFY);
                if (li == null) return false;
                startActivity(li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception e) {
                return false;
            }
        }
        final long limite = System.currentTimeMillis() + 12000;
        Runnable intentar = new Runnable() {
            @Override public void run() {
                MediaController ctl = controlSpotify();
                if (ctl == null) {
                    if (System.currentTimeMillis() < limite) ui.postDelayed(this, 500);
                    return;
                }
                if (q == null || q.isEmpty()) ctl.getTransportControls().play();
                else ctl.getTransportControls().playFromSearch(q, extrasBusqueda(q, tipo));
                ui.postDelayed(() -> {
                    PlaybackState st = ctl.getPlaybackState();
                    if (st == null || st.getState() != PlaybackState.STATE_PLAYING) ctl.getTransportControls().play();
                    if (volver) ui.postDelayed(MainActivity.this::volverATroco, 800);
                }, 2500);
            }
        };
        ui.postDelayed(intentar, c == null ? 1500 : 0);
        return true;
    }

    private boolean controlPorSesion(String accion) {
        MediaController c = controlSpotify();
        if (c == null) return false;
        MediaController.TransportControls t = c.getTransportControls();
        switch (accion) {
            case "pausar": t.pause(); return true;
            case "seguir": t.play(); return true;
            case "siguiente": t.skipToNext(); return true;
            case "anterior": t.skipToPrevious(); return true;
            default: return false;
        }
    }

    /** ¿Está sonando música de verdad? (no cuenta la voz de Troco) */
    private boolean musicaSonando() {
        try {
            for (AudioPlaybackConfiguration c : audio.getActivePlaybackConfigurations())
                if (c.getAudioAttributes().getUsage() == AudioAttributes.USAGE_MEDIA) return true;
        } catch (Exception ignored) {
        }
        return false;
    }

    /** Insiste hasta que Spotify suene: repite la búsqueda cuando ya cargó y, si hace falta, le da "play". Luego vuelve a Troco. */
    private void asegurarQueSuene(String consulta, String tipo, boolean volver) {
        final long t0 = System.currentTimeMillis();
        final int[] paso = {0};
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                long dt = System.currentTimeMillis() - t0;
                if (musicaSonando()) {
                    if (volver) ui.postDelayed(MainActivity.this::volverATroco, 1500);
                    return;
                }
                if (paso[0] == 0 && dt > 4500) { paso[0] = 1; reproducir(consulta, tipo); }
                else if (paso[0] == 1 && dt > 8500) { paso[0] = 2; teclaMultimedia(KeyEvent.KEYCODE_MEDIA_PLAY); }
                else if (paso[0] == 2 && dt > 11000) { paso[0] = 3; reproducir(consulta, tipo); }
                else if (dt > 15000) {
                    if (volver) volverATroco();
                    return;
                }
                ui.postDelayed(this, 500);
            }
        }, 800);
    }

    private void teclaMultimedia(int codigo) {
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, codigo));
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, codigo));
    }

    /** Spotify se abre encima; Troco vuelve a la pantalla para seguir escuchándote (la música sigue sonando). */
    private void volverATroco() {
        try {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) {
        }
    }

    // ---------- Pantalla ----------
    private void pantallaCompleta() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco) pantallaCompleta();
    }

    @Override
    protected void onResume() {
        super.onResume();
        enPantalla = true;
        web.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        enPantalla = false;
        detenerEscucha(true);
        web.onPause();
    }

    @Override
    protected void onDestroy() {
        detenerEscucha(true);
        if (reconocedor != null) reconocedor.destroy();
        if (tts != null) tts.shutdown();
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    // ---------- Eventos hacia la página ----------
    private void evento(String tipo, String id, String nombre, String dato) {
        try {
            JSONObject o = new JSONObject();
            o.put("tipo", tipo).put("id", id).put("evento", nombre);
            if (dato != null) o.put("dato", dato);
            String js = "window.__trocoNativo&&window.__trocoNativo(" + o + ")";
            ui.post(() -> web.evaluateJavascript(js, null));
        } catch (Exception ignored) {
        }
    }

    // ---------- Silenciar el "bip" del reconocedor ----------
    private void silenciarBip(boolean si) {
        if (si == silenciado) return;
        silenciado = si;
        int dir = si ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE;
        for (int stream : new int[]{AudioManager.STREAM_SYSTEM, AudioManager.STREAM_NOTIFICATION}) {
            try {
                audio.adjustStreamVolume(stream, dir, 0);
            } catch (SecurityException ignored) {
                // Algunas tablets no dejan silenciar sin permiso de "No molestar": se oye el bip y ya.
            }
        }
    }

    // ---------- Reconocimiento de voz ----------
    private void empezarEscucha(String id, String idioma) {
        if (!tieneMic()) {
            evento("oido", id, "error", "not-allowed");
            evento("oido", id, "end", null);
            pedirMic();
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            evento("oido", id, "error", "service-not-allowed");
            evento("oido", id, "end", null);
            return;
        }
        if (reconocedor == null) reconocedor = SpeechRecognizer.createSpeechRecognizer(this);
        else reconocedor.cancel();
        final int miTurno = ++idEscucha;
        reconocedor.setRecognitionListener(new RecognitionListener() {
            boolean termino = false;
            private boolean vigente() { return miTurno == idEscucha && !termino; }
            private void fin() {
                if (termino) return;
                termino = true;
                evento("oido", id, "end", null);
            }
            @Override public void onReadyForSpeech(Bundle p) { if (vigente()) { evento("oido", id, "start", null); evento("oido", id, "audiostart", null); } }
            @Override public void onBeginningOfSpeech() { if (vigente()) evento("oido", id, "soundstart", null); }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { if (vigente()) evento("oido", id, "soundend", null); }
            @Override public void onError(int e) {
                if (!vigente()) return;
                String err;
                switch (e) {
                    case SpeechRecognizer.ERROR_NO_MATCH:
                    case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: err = "no-speech"; break;
                    case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: err = "not-allowed"; break;
                    case SpeechRecognizer.ERROR_NETWORK:
                    case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: err = "network"; break;
                    case SpeechRecognizer.ERROR_AUDIO: err = "audio-capture"; break;
                    case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: err = "busy"; break;
                    default: err = "aborted";
                }
                // Si el reconocedor quedó trabado, se crea uno nuevo para la próxima vez.
                if (e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || e == SpeechRecognizer.ERROR_CLIENT || e == 11 /* SERVER_DISCONNECTED */) {
                    try { reconocedor.destroy(); } catch (Exception ignored) { }
                    reconocedor = null;
                }
                evento("oido", id, "error", err);
                fin();
            }
            @Override public void onPartialResults(Bundle p) {
                if (!vigente()) return;
                ArrayList<String> r = p.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty() && !r.get(0).isEmpty()) evento("oido", id, "parcial", r.get(0));
            }
            @Override public void onResults(Bundle p) {
                if (!vigente()) return;
                ArrayList<String> r = p.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                evento("oido", id, "final", r != null && !r.isEmpty() ? r.get(0) : "");
                fin();
            }
            @Override public void onEvent(int t, Bundle p) { }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, idioma);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        // Que no corte al primer silencio corto (algunos reconocedores lo ignoran; la página además espera).
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 1500L);
        silenciarBip(true);
        reconocedor.startListening(i);
    }

    private void detenerEscucha(boolean cancelar) {
        idEscucha++;
        if (reconocedor != null) {
            if (cancelar) reconocedor.cancel();
            else reconocedor.stopListening();
        }
        // El bip se deja silenciado un momento por si la página vuelve a escuchar enseguida.
        ui.postDelayed(() -> silenciarBip(false), 1500);
    }

    // ---------- Puente JavaScript ----------
    class Puente {
        @JavascriptInterface
        public void escuchar(String id, String idioma) {
            ui.post(() -> empezarEscucha(id, idioma == null || idioma.isEmpty() ? "es-CO" : idioma));
        }

        @JavascriptInterface
        public void dejarDeEscuchar(boolean cancelar) {
            ui.post(() -> detenerEscucha(cancelar));
        }

        @JavascriptInterface
        public boolean vozLista() {
            return ttsListo;
        }

        @JavascriptInterface
        public String voces() {
            JSONArray a = new JSONArray();
            if (!ttsListo) return a.toString();
            try {
                for (Voice v : tts.getVoices()) {
                    if (!"spa".equals(v.getLocale().getISO3Language())) continue;
                    if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    JSONObject o = new JSONObject();
                    o.put("name", v.getName());
                    o.put("lang", v.getLocale().toLanguageTag());
                    o.put("red", v.isNetworkConnectionRequired());
                    o.put("calidad", v.getQuality());
                    a.put(o);
                }
            } catch (Exception ignored) {
            }
            return a.toString();
        }

        @JavascriptInterface
        public void hablar(String id, String texto, String voz, float tono, float velocidad, boolean encolar) {
            ui.post(() -> {
                if (!ttsListo) {
                    evento("voz", id, "error", "not-ready");
                    return;
                }
                if (voz != null && !voz.isEmpty()) {
                    for (Voice v : tts.getVoices()) {
                        if (v.getName().equals(voz)) {
                            tts.setVoice(v);
                            break;
                        }
                    }
                }
                tts.setPitch(tono > 0 ? tono : 1f);
                tts.setSpeechRate(velocidad > 0 ? velocidad : 1f);
                tts.speak(texto, encolar ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH, null, id);
            });
        }

        @JavascriptInterface
        public void programarAlarma(String id, double fin, String titulo, String texto, String repetir) {
            Alarmas.programar(MainActivity.this, id, (long) fin, titulo, texto, repetir);
        }

        @JavascriptInterface
        public void cancelarAlarma(String id) {
            Alarmas.cancelar(MainActivity.this, id);
        }

        @JavascriptInterface
        public void configurarTelegram(String token, String chat) {
            Alarmas.prefs(MainActivity.this).edit().putString("tg_token", token == null ? "" : token).putString("tg_chat", chat == null ? "" : chat).apply();
        }

        @JavascriptInterface
        public void http(String id, String metodo, String url, String encabezados, String cuerpo) {
            MainActivity.this.http(id, metodo, url, encabezados, cuerpo);
        }

        @JavascriptInterface
        public void pedirGoogle(String id, String scopesJson) {
            ui.post(() -> MainActivity.this.pedirGoogle(id, scopesJson));
        }

        @JavascriptInterface
        public int version() {
            return 9;
        }

        // Habla con el agente de Troco en el Mac (solo direcciones de la red de la casa).
        @JavascriptInterface
        public void mac(String id, String metodo, String url, String codigo, String cuerpo) {
            new Thread(() -> {
                HttpURLConnection con = null;
                try {
                    URL u = new URL(url);
                    String h = u.getHost();
                    boolean local = h.startsWith("192.168.") || h.startsWith("10.") || h.endsWith(".local")
                        || h.matches("172\\.(1[6-9]|2\\d|3[01])\\..*");
                    if (!"http".equals(u.getProtocol()) || !local) throw new SecurityException("Solo se permite el Mac de la casa");
                    con = (HttpURLConnection) u.openConnection();
                    con.setRequestMethod("POST".equals(metodo) ? "POST" : "GET");
                    con.setConnectTimeout(5000);
                    con.setReadTimeout(u.getPath().endsWith("/emparejar") ? 100000 : 15000); // espera a que toques "Permitir" en el Mac
                    con.setRequestProperty("X-Troco-Clave", codigo == null ? "" : codigo);
                    if (cuerpo != null && !cuerpo.isEmpty()) {
                        con.setDoOutput(true);
                        con.setRequestProperty("Content-Type", "application/json");
                        try (OutputStream os = con.getOutputStream()) {
                            os.write(cuerpo.getBytes("UTF-8"));
                        }
                    }
                    int codigoHttp = con.getResponseCode();
                    InputStream in = codigoHttp < 400 ? con.getInputStream() : con.getErrorStream();
                    String txt = "";
                    if (in != null) try (Scanner sc = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
                        txt = sc.hasNext() ? sc.next() : "";
                    }
                    evento("mac", id, "respuesta", new JSONObject().put("status", codigoHttp).put("body", txt).toString());
                } catch (Exception e) {
                    evento("mac", id, "error", "No pude hablar con el Mac (" + e.getMessage() + ")");
                } finally {
                    if (con != null) con.disconnect();
                }
            }).start();
        }

        @JavascriptInterface
        public String musica(String accion, String consulta, String tipo, boolean volver) {
            switch (accion) {
                case "reproducir": {
                    // Primero, por la sesión de Spotify (lo más confiable). Si no hay acceso, por la búsqueda de Android.
                    if (reproducirPorSesion(consulta, tipo, volver)) return "spotify";
                    String r = reproducir(consulta, tipo);
                    if ("ninguna".equals(r)) return r;
                    asegurarQueSuene(consulta, tipo, volver);
                    return r;
                }
                case "buscar":
                    return buscarEnSpotify(consulta);
                case "abrir": {
                    // Abre Spotify para que aparezca como dispositivo (la API le da play); luego vuelve.
                    Intent li = getPackageManager().getLaunchIntentForPackage(SPOTIFY);
                    if (li == null) return "ninguna";
                    try {
                        startActivity(li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception e) {
                        return "ninguna";
                    }
                    if (volver) ui.postDelayed(MainActivity.this::volverATroco, 6000);
                    return "spotify";
                }
                case "volver":
                    ui.postDelayed(MainActivity.this::volverATroco, 1200);
                    return "ok";
                case "pausar": if (!controlPorSesion("pausar")) teclaMultimedia(KeyEvent.KEYCODE_MEDIA_PAUSE); return "ok";
                case "seguir": if (!controlPorSesion("seguir")) teclaMultimedia(KeyEvent.KEYCODE_MEDIA_PLAY); return "ok";
                case "siguiente": if (!controlPorSesion("siguiente")) teclaMultimedia(KeyEvent.KEYCODE_MEDIA_NEXT); return "ok";
                case "anterior": if (!controlPorSesion("anterior")) teclaMultimedia(KeyEvent.KEYCODE_MEDIA_PREVIOUS); return "ok";
                case "volumen": {
                    int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                    int actual = audio.getStreamVolume(AudioManager.STREAM_MUSIC);
                    int nuevo;
                    if ("subir".equals(consulta)) nuevo = Math.min(max, actual + Math.max(1, max / 6));
                    else if ("bajar".equals(consulta)) nuevo = Math.max(0, actual - Math.max(1, max / 6));
                    else {
                        int pct = 50;
                        try { pct = Integer.parseInt(consulta.replaceAll("\\D", "")); } catch (Exception ignored) { }
                        nuevo = Math.round(max * Math.max(0, Math.min(100, pct)) / 100f);
                    }
                    audio.setStreamVolume(AudioManager.STREAM_MUSIC, nuevo, AudioManager.FLAG_SHOW_UI);
                    return String.valueOf(Math.round(100f * nuevo / max));
                }
                case "hay_spotify":
                    return instalada(SPOTIFY) ? "si" : "no";
                default:
                    return "accion desconocida";
            }
        }

        // Android solo deja que Troco vuelva a la pantalla (después de abrir Spotify) con el permiso
        // "Mostrar sobre otras apps".
        @JavascriptInterface
        public boolean accesoMusica() {
            return MainActivity.this.accesoMusica();
        }

        @JavascriptInterface
        public void pedirAccesoMusica() {
            ui.post(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void abrirInfoApp() {
            ui.post(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public boolean permisoVolver() {
            return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(MainActivity.this);
        }

        @JavascriptInterface
        public void pedirPermisoVolver() {
            ui.post(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {
                }
            });
        }

        // Abre la app de Claude con una pregunta lista (la respuesta sale allá).
        @JavascriptInterface
        public String abrirClaude(String texto) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto);
            if (instalada("com.anthropic.claude")) i.setPackage("com.anthropic.claude");
            else return "no";
            try {
                startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return "ok";
            } catch (Exception e) {
                return "no";
            }
        }

        @JavascriptInterface
        public void buscarMac(String id) {
            new Thread(() -> MainActivity.this.buscarMac(id)).start();
        }

        @JavascriptInterface
        public String spotifyPendiente() {
            String e = enlaceSpotify;
            enlaceSpotify = null;
            return e;
        }

        // Inicio de sesión de Spotify en Chrome (solo esa dirección).
        @JavascriptInterface
        public void abrirAutorizacion(String url) {
            if (url == null || !url.startsWith("https://accounts.spotify.com/authorize?")) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void abrirEnNavegador(String url) {
            if (url == null || !url.startsWith(URL)) return; // solo descargas de Troco (actualizaciones)
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void callar() {
            ui.post(() -> {
                if (tts != null) tts.stop();
            });
        }
    }
}
