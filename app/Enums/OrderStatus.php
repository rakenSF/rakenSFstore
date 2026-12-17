<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pendiente = 'pendiente';
    case Pagado = 'pagado';
    case Preparando = 'preparando';
    case Enviado = 'enviado';
    case Entregado = 'entregado';
    case Cancelado = 'cancelado';
    case Reembolsado = 'reembolsado';

    /**
     * Estados a los que se puede pasar desde el estado actual.
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Pendiente => [self::Pagado, self::Cancelado],
            self::Pagado => [self::Preparando, self::Cancelado, self::Reembolsado],
            self::Preparando => [self::Enviado, self::Cancelado, self::Reembolsado],
            self::Enviado => [self::Entregado, self::Reembolsado],
            self::Entregado => [self::Reembolsado],
            self::Cancelado, self::Reembolsado => [],
        };
    }

    public function canTransitionTo(self $to): bool
    {
        return in_array($to, $this->allowedTransitions(), true);
    }

    /** Estados que cuentan como venta efectiva (para reportes y reseñas). */
    public static function paidStates(): array
    {
        return [self::Pagado, self::Preparando, self::Enviado, self::Entregado];
    }

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
