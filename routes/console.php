<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Pedidos web sin pagar: se cancelan y su stock vuelve a la venta (ver store.pending_order_hours).
Schedule::command('orders:expire-pending')->hourly()->withoutOverlapping();

// Sesiones (tokens) vencidas hace más de un día.
Schedule::command('sanctum:prune-expired --hours=24')->daily();
