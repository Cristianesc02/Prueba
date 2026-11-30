package co.troco.app;

import android.service.notification.NotificationListenerService;

/**
 * No lee ni guarda notificaciones: Android exige este servicio (con "acceso a notificaciones")
 * para que Troco pueda controlar la música de Spotify (reproducir, pausar, siguiente) sin abrirlo.
 */
public class TrocoNotis extends NotificationListenerService {
}
