<?php

namespace App\Services;

use App\Enums\SaleDocumentType;
use App\Models\Order;
use App\Models\SaleDocument;
use Illuminate\Support\Facades\DB;

/**
 * Emite boletas y facturas de venta con correlativo por serie (B001, F001).
 * Los precios de la tienda incluyen IGV: aquí se separa la base imponible del impuesto.
 * Más adelante, el envío a SUNAT se conectará a partir de estos comprobantes (sunat_status).
 */
class SaleDocumentService
{
    /** Emite el comprobante del pedido. Si ya tiene uno, lo devuelve sin duplicarlo. */
    public function issueFor(Order $order): SaleDocument
    {
        return DB::transaction(function () use ($order) {
            if ($existing = SaleDocument::where('order_id', $order->id)->first()) {
                return $existing;
            }

            $billing = $order->billing ?? [];
            $type = ($billing['type'] ?? null) === SaleDocumentType::Factura->value
                ? SaleDocumentType::Factura
                : SaleDocumentType::Boleta;

            $series = $type->series();
            $number = $this->nextNumber($series);

            $total = round((float) $order->total, 2);
            $rate = (float) config('store.documents.igv_rate', 18);
            $subtotal = round($total / (1 + $rate / 100), 2);

            $address = $order->shipping_address ?? [];

            return SaleDocument::create([
                'order_id' => $order->id,
                'type' => $type,
                'series' => $series,
                'number' => $number,
                'customer_doc_type' => $billing['doc_type'] ?? (isset($address['document_number']) ? 'DNI' : null),
                'customer_doc_number' => $billing['doc_number'] ?? ($address['document_number'] ?? null),
                'customer_name' => $billing['name'] ?? ($address['recipient'] ?? $order->user?->name),
                'customer_address' => $billing['address'] ?? null,
                'issued_at' => now(),
                'subtotal' => $subtotal,
                'igv' => round($total - $subtotal, 2),
                'total' => $total,
                'status' => 'emitido',
                'sunat_status' => 'pendiente',
            ]);
        });
    }

    /** Marca como anulado el comprobante del pedido (con SUNAT corresponderá una nota de crédito). */
    public function voidFor(Order $order): void
    {
        SaleDocument::where('order_id', $order->id)->update(['status' => 'anulado']);
    }

    private function nextNumber(string $series): int
    {
        DB::table('document_sequences')->insertOrIgnore([
            'series' => $series, 'last_number' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);

        // El bloqueo de la fila de la serie garantiza correlativos sin saltos ni duplicados.
        $last = (int) DB::table('document_sequences')->where('series', $series)->lockForUpdate()->value('last_number');
        DB::table('document_sequences')->where('series', $series)->update(['last_number' => $last + 1, 'updated_at' => now()]);

        return $last + 1;
    }
}
