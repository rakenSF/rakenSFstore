<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            // Compras como invitado (sin cuenta): datos de contacto y código de acceso al pedido.
            $table->string('customer_name', 120)->nullable()->after('seller_id');
            $table->string('customer_email', 190)->nullable()->after('customer_name');
            $table->string('customer_phone', 20)->nullable()->after('customer_email');
            // Solo se guarda el hash del código; el código en claro lo recibe únicamente el comprador.
            $table->string('guest_token_hash', 64)->nullable()->after('customer_phone');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['customer_name', 'customer_email', 'customer_phone', 'guest_token_hash']);
        });
    }
};
