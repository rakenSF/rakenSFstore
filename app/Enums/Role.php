<?php

namespace App\Enums;

enum Role: string
{
    case Cliente = 'cliente';
    case Vendedor = 'vendedor';
    case SuperAdmin = 'super_admin';
}
