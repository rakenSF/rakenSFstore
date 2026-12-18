<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            $table->renameColumn('city', 'district');
        });

        Schema::table('addresses', function (Blueprint $table) {
            $table->string('recipient', 120)->nullable()->after('user_id');
            $table->string('document_number', 12)->nullable()->after('recipient');
            $table->string('province', 100)->nullable()->after('department');
            $table->string('reference')->nullable()->after('street');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('shipping_cost', 10, 2)->default(0)->after('discount');
        });

        Schema::table('payments', function (Blueprint $table) {
            // Código de operación que informa el cliente en pagos manuales (Yape, Plin, transferencia).
            $table->string('reference', 100)->nullable()->after('transaction_id');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn('reference');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('shipping_cost');
        });

        Schema::table('addresses', function (Blueprint $table) {
            $table->dropColumn(['recipient', 'document_number', 'province', 'reference']);
        });

        Schema::table('addresses', function (Blueprint $table) {
            $table->renameColumn('district', 'city');
        });
    }
};
