<?php

namespace App\Enums;

/** Tipo de comprobante de venta. La factura requiere RUC del cliente. */
enum SaleDocumentType: string
{
    case Boleta = 'boleta';
    case Factura = 'factura';

    public function series(): string
    {
        return $this === self::Factura
            ? (string) config('store.documents.factura_series', 'F001')
            : (string) config('store.documents.boleta_series', 'B001');
    }
}
