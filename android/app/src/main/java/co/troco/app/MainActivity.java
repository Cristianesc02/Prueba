package co.troco.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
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

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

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
        web.setWebViewClient(new WebViewClient());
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
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { evento("voz", id, "start", null); }
                    @Override public void onDone(String id) { evento("voz", id, "end", null); }
                    @Override public void onError(String id) { evento("voz", id, "error", "synthesis-failed"); }
                    @Override public void onRangeStart(String id, int ini, int fin, int frame) { evento("voz", id, "boundary", null); }
                });
                evento("voz", "", "voces", null);
            }
        });

        if (!tieneMic()) pedirMic();
        web.loadUrl(URL);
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
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (pedidoPendiente != null) {
            if (ok) pedidoPendiente.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pedidoPendiente.deny();
            pedidoPendiente = null;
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
        web.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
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
        public void callar() {
            ui.post(() -> {
                if (tts != null) tts.stop();
            });
        }
    }
}
