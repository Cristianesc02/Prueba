package co.troco.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Iterator;

/**
 * Alarmas del sistema: Troco las programa y Android las hace sonar aunque la app esté cerrada.
 * Se guardan para reprogramarlas si la tablet se reinicia. Las que se repiten
 * ("todos los lunes a las 9", "cada 45 min") calculan solas la siguiente vez.
 */
final class Alarmas {
    private Alarmas() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("troco", Context.MODE_PRIVATE);
    }

    static JSONObject todas(Context c) {
        try {
            return new JSONObject(prefs(c).getString("alarmas", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static void guardarTodas(Context c, JSONObject o) {
        prefs(c).edit().putString("alarmas", o.toString()).apply();
    }

    static void programar(Context c, String id, long fin, String titulo, String texto, String repetir) {
        try {
            JSONObject todas = todas(c);
            JSONObject a = new JSONObject();
            a.put("fin", fin).put("titulo", titulo).put("texto", texto);
            if (repetir != null && !repetir.isEmpty()) a.put("repetir", new JSONObject(repetir));
            todas.put(id, a);
            guardarTodas(c, todas);
            agendar(c, id, fin);
        } catch (Exception ignored) {
        }
    }

    static void cancelar(Context c, String id) {
        JSONObject todas = todas(c);
        todas.remove(id);
        guardarTodas(c, todas);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(intento(c, id));
    }

    private static PendingIntent intento(Context c, String id) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction("co.troco.ALARMA").putExtra("id", id);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void agendar(Context c, String id, long fin) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = intento(c, id);
        boolean exacta = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exacta) {
            // Como un despertador: suena a la hora exacta aunque la tablet esté en reposo.
            PendingIntent abrir = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(fin, abrir), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, pi);
        }
    }

    /** Llamado cuando suena: la quita o calcula la siguiente si se repite. Devuelve los datos de la alarma. */
    static JSONObject alSonar(Context c, String id) {
        JSONObject todas = todas(c);
        JSONObject a = todas.optJSONObject(id);
        if (a == null) return null;
        JSONObject rep = a.optJSONObject("repetir");
        if (rep != null) {
            long sig = siguiente(rep, System.currentTimeMillis());
            if (sig > 0) {
                try {
                    a.put("fin", sig);
                    todas.put(id, a);
                    guardarTodas(c, todas);
                    agendar(c, id, sig);
                } catch (Exception ignored) {
                }
            }
        } else {
            todas.remove(id);
            guardarTodas(c, todas);
        }
        return a;
    }

    /** Tras reiniciar la tablet: vuelve a programar todo. */
    static void reprogramarTodas(Context c) {
        JSONObject todas = todas(c);
        long ahora = System.currentTimeMillis();
        Iterator<String> it = todas.keys();
        JSONObject nuevas = new JSONObject();
        while (it.hasNext()) {
            String id = it.next();
            JSONObject a = todas.optJSONObject(id);
            if (a == null) continue;
            long fin = a.optLong("fin");
            JSONObject rep = a.optJSONObject("repetir");
            if (fin <= ahora && rep != null) fin = siguiente(rep, ahora);
            if (fin <= ahora) continue; // ya pasó y no se repite
            try {
                a.put("fin", fin);
                nuevas.put(id, a);
            } catch (Exception ignored) {
            }
            agendar(c, id, fin);
        }
        guardarTodas(c, nuevas);
    }

    /** Igual que agenda.siguiente() en la página: { cada: min } o { dias: [0=domingo..6], hora: "HH:MM" }. */
    static long siguiente(JSONObject rep, long desde) {
        int cada = rep.optInt("cada", 0);
        if (cada > 0) return desde + cada * 60000L;
        JSONArray dias = rep.optJSONArray("dias");
        String hora = rep.optString("hora", "");
        if (dias == null || !hora.contains(":")) return -1;
        int h = Integer.parseInt(hora.split(":")[0]);
        int m = Integer.parseInt(hora.split(":")[1]);
        for (int k = 0; k <= 7; k++) {
            Calendar cal = Calendar.getInstance();
            cal.setTimeInMillis(desde);
            cal.add(Calendar.DAY_OF_YEAR, k);
            cal.set(Calendar.HOUR_OF_DAY, h);
            cal.set(Calendar.MINUTE, m);
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            int dia = cal.get(Calendar.DAY_OF_WEEK) - 1; // Calendar: 1=domingo
            if (cal.getTimeInMillis() > desde + 1000) {
                for (int i = 0; i < dias.length(); i++) if (dias.optInt(i, -1) == dia) return cal.getTimeInMillis();
            }
        }
        return -1;
    }
}
