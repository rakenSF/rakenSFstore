<?php

namespace App\Payments;

use App\Enums\PaymentStatus;

final readonly class GatewayResult
{
    public function __construct(
        public PaymentStatus $status,
        public ?string $transactionId = null,
        public ?string $message = null,
        /** Código de operación informado por el cliente (pagos manuales). */
        public ?string $reference = null,
    ) {}
}
