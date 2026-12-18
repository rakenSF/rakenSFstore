<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Índices para los reportes (pedidos por fecha) y para la búsqueda de productos.
     * El índice FULLTEXT solo existe en MySQL/MariaDB; en SQLite (tests) la búsqueda usa LIKE.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->index('created_at');
        });

        if ($this->supportsFullText()) {
            Schema::table('products', function (Blueprint $table) {
                $table->fullText(['name', 'description']);
            });
        }
    }

    public function down(): void
    {
        if ($this->supportsFullText()) {
            Schema::table('products', function (Blueprint $table) {
                $table->dropFullText(['name', 'description']);
            });
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
        });
    }

    private function supportsFullText(): bool
    {
        return in_array(Schema::getConnection()->getDriverName(), ['mysql', 'mariadb'], true);
    }
};
