<?php

namespace App\Services;

/** Costo de envío con tarifa fija por zona (configurada en config/store.php). */
class ShippingCalculator
{
    public function costFor(string $department): float
    {
        $localDepartments = array_map('mb_strtolower', config('store.shipping.local_departments', []));

        return in_array(mb_strtolower(trim($department)), $localDepartments, true)
            ? (float) config('store.shipping.local_cost')
            : (float) config('store.shipping.province_cost');
    }
}
