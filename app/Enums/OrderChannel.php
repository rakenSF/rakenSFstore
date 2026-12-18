<?php

namespace App\Enums;

/** Canal de venta: tienda en línea o tienda física (módulo vendedor). */
enum OrderChannel: string
{
    case Web = 'web';
    case Tienda = 'tienda';
}
