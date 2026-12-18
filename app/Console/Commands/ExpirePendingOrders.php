<?php

namespace App\Console\Commands;

use App\Enums\OrderChannel;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\OrderStatusService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;

/**
 * Cancela los pedidos web que siguen sin pagar pasado el plazo (store.pending_order_hours),
 * para que el stock que reservaron vuelva a estar disponible.
 */
#[Signature('orders:expire-pending {--hours= : Plazo en horas (por defecto, el de config/store.php)}')]
#[Description('Cancela los pedidos web sin pagar y devuelve su stock')]
class ExpirePendingOrders extends Command
{
    public function handle(OrderStatusService $statuses): int
    {
        $hours = (int) ($this->option('hours') ?: config('store.pending_order_hours'));

        $expired = 0;
        Order::query()
            ->where('status', OrderStatus::Pendiente)
            ->where('channel', OrderChannel::Web)
            ->where('created_at', '<', now()->subHours($hours))
            // Si el cliente ya envió su código de Yape/Plin/transferencia, lo decide el admin.
            ->whereDoesntHave('latestPayment', fn (Builder $p) => $p->whereNotNull('reference'))
            ->orderBy('id')
            ->each(function (Order $order) use ($statuses, &$expired) {
                $statuses->transition($order, OrderStatus::Cancelado);
                $expired++;
            });

        $this->info("Pedidos vencidos cancelados: {$expired}");

        return self::SUCCESS;
    }
}
