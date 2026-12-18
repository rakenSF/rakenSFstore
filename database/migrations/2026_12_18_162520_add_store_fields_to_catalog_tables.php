<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->string('description')->nullable()->after('slug');
        });

        Schema::table('products', function (Blueprint $table) {
            // Lista corta de características destacadas que se muestran junto al precio.
            $table->json('highlights')->nullable()->after('description');
        });

        Schema::table('product_variants', function (Blueprint $table) {
            // Precio anterior (tachado). Si es mayor que price, el producto está en oferta.
            $table->decimal('compare_price', 10, 2)->nullable()->after('price');
        });

        Schema::create('product_specs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->string('value', 120);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->index(['name', 'value']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_specs');

        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn('compare_price');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('highlights');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn('description');
        });
    }
};
