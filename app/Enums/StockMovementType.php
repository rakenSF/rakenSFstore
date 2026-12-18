<?php

namespace App\Enums;

/** Motivo de cada entrada o salida de stock registrada en el kardex. */
enum StockMovementType: string
{
    case Compra = 'compra';
    case AnulacionCompra = 'anulacion_compra';
    case VentaWeb = 'venta_web';
    case VentaTienda = 'venta_tienda';
    case Devolucion = 'devolucion';
    case Ajuste = 'ajuste';

    public function label(): string
    {
        return match ($this) {
            self::Compra => 'Compra',
            self::AnulacionCompra => 'Anulación de compra',
            self::VentaWeb => 'Venta web',
            self::VentaTienda => 'Venta en tienda',
            self::Devolucion => 'Devolución',
            self::Ajuste => 'Ajuste manual',
        };
    }
}
