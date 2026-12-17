<?php

namespace App\Enums;

enum Role: string
{
    case Cliente = 'cliente';
    case SuperAdmin = 'super_admin';
}
