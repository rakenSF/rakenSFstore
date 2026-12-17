<?php

namespace App\Enums;

enum ShipmentStatus: string
{
    case Pendiente = 'pendiente';
    case EnTransito = 'en_transito';
    case Entregado = 'entregado';
    case Devuelto = 'devuelto';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
