<?php

namespace App\Payments;

use App\Payments\Gateways\ManualGateway;
use App\Payments\Gateways\SimulatedGateway;
use InvalidArgumentException;

class PaymentGatewayManager
{
    /** nombre => clase. Agregar aquí 'culqi' => CulqiGateway::class, etc. */
    private const GATEWAYS = [
        'simulado' => SimulatedGateway::class,
        'yape' => ManualGateway::class,
        'plin' => ManualGateway::class,
        'transferencia' => ManualGateway::class,
    ];

    /** Métodos habilitados (PAYMENT_METHODS en .env) que además tienen implementación. */
    public function available(): array
    {
        return array_values(array_intersect(
            (array) config('services.payments.methods', []),
            array_keys(self::GATEWAYS),
        ));
    }

    /**
     * Métodos habilitados con los datos que necesita ver el cliente.
     *
     * @return list<array{key: string, label: string, type: string, description: ?string, account: ?string, holder: ?string}>
     */
    public function describe(): array
    {
        return array_map(function (string $key) {
            $info = config("store.payment_methods.{$key}", []);

            return [
                'key' => $key,
                'label' => $info['label'] ?? ucfirst($key),
                'type' => $info['type'] ?? 'card',
                'description' => $info['description'] ?? null,
                'account' => $info['account'] ?? null,
                'holder' => $info['holder'] ?? null,
            ];
        }, $this->available());
    }

    public function gateway(string $name): PaymentGateway
    {
        if (! in_array($name, $this->available(), true)) {
            throw new InvalidArgumentException("Pasarela de pago no disponible: {$name}");
        }

        $class = self::GATEWAYS[$name];

        return $class === ManualGateway::class
            ? new ManualGateway($name)
            : app($class);
    }
}
