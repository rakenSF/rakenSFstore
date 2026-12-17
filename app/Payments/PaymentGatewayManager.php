<?php

namespace App\Payments;

use App\Payments\Gateways\SimulatedGateway;
use InvalidArgumentException;

class PaymentGatewayManager
{
    /** nombre => clase. Agregar aquí 'culqi' => CulqiGateway::class, etc. */
    private const GATEWAYS = [
        'simulado' => SimulatedGateway::class,
    ];

    /** Métodos habilitados (PAYMENT_METHODS en .env) que además tienen implementación. */
    public function available(): array
    {
        return array_values(array_intersect(
            (array) config('services.payments.methods', []),
            array_keys(self::GATEWAYS),
        ));
    }

    public function gateway(string $name): PaymentGateway
    {
        if (! in_array($name, $this->available(), true)) {
            throw new InvalidArgumentException("Pasarela de pago no disponible: {$name}");
        }

        return app(self::GATEWAYS[$name]);
    }
}
