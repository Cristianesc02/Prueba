package co.troco.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;

/** Suena una alarma: notificación con sonido (si Troco no está en pantalla) y aviso por Telegram si está configurado. */
public class AlarmReceiver extends BroadcastReceiver {
    static final String CANAL = "troco_alarmas";

    @Override
    public void onReceive(Context c, Intent intent) {
        String id = intent.getStringExtra("id");
        if (id == null) return;
        JSONObject a = Alarmas.alSonar(c, id);
        if (a == null) return;
        // Con Troco abierto en pantalla, la página ya muestra la alarma, la dice en voz alta y avisa por Telegram.
        if (MainActivity.enPantalla) return;

        String titulo = a.optString("titulo", "Troco");
        String texto = a.optString("texto", "");
        notificar(c, id, titulo, texto);

        final PendingResult pendiente = goAsync();
        new Thread(() -> {
            try {
                telegram(c, titulo + (texto.isEmpty() ? "" : "\n" + texto));
            } finally {
                pendiente.finish();
            }
        }).start();
    }

    static void crearCanal(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CANAL) != null) return;
        NotificationChannel ch = new NotificationChannel(CANAL, "Alarmas y recordatorios", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Timers, recordatorios y pomodoro de Troco");
        Uri sonido = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        ch.setSound(sonido, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ch.enableVibration(true);
        nm.createNotificationChannel(ch);
    }

    private static void notificar(Context c, String id, String titulo, String texto) {
        crearCanal(c);
        Intent abrir = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("alarma", titulo);
        PendingIntent pi = PendingIntent.getActivity(c, id.hashCode(), abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = (Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c))
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(titulo)
            .setContentText(texto.isEmpty() ? "Toca para hablar con Troco" : texto)
            .setCategory(Notification.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .setFullScreenIntent(pi, true);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        try {
            nm.notify(id.hashCode(), b.build());
        } catch (SecurityException ignored) {
            // Sin permiso de notificaciones: queda el aviso por Telegram (si está configurado).
        }
    }

    /** Envía un mensaje al Telegram de Cristian (bot y chat guardados desde los ajustes de Troco). */
    static void telegram(Context c, String mensaje) {
        String token = Alarmas.prefs(c).getString("tg_token", "");
        String chat = Alarmas.prefs(c).getString("tg_chat", "");
        if (token.isEmpty() || chat.isEmpty()) return;
        HttpURLConnection con = null;
        try {
            URL url = new URL("https://api.telegram.org/bot" + token + "/sendMessage");
            con = (HttpURLConnection) url.openConnection();
            con.setRequestMethod("POST");
            con.setDoOutput(true);
            con.setConnectTimeout(10000);
            con.setReadTimeout(10000);
            con.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            String cuerpo = "chat_id=" + URLEncoder.encode(chat, "UTF-8") + "&text=" + URLEncoder.encode(mensaje, "UTF-8");
            try (OutputStream os = con.getOutputStream()) {
                os.write(cuerpo.getBytes("UTF-8"));
            }
            con.getResponseCode();
        } catch (Exception ignored) {
        } finally {
            if (con != null) con.disconnect();
        }
    }
}
