<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['cliente', 'vendedor', 'super_admin'])->default('cliente')->change();
        });

        Schema::table('product_variants', function (Blueprint $table) {
            // Costo promedio ponderado (sin IGV). Solo lo ve el administrador.
            $table->decimal('cost', 12, 4)->nullable()->after('compare_price');
        });

        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('ruc', 11)->unique();
            $table->string('name');
            $table->string('address')->nullable();
            $table->string('phone', 30)->nullable();
            $table->string('email')->nullable();
            $table->timestamps();
        });

        Schema::create('purchases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('supplier_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->enum('document_type', ['factura', 'boleta', 'otro'])->default('factura');
            $table->string('series', 10);
            $table->string('number', 20);
            $table->date('issue_date')->index();
            $table->decimal('discount_total', 12, 2)->default(0);
            $table->decimal('subtotal', 12, 2); // base imponible (después de descuentos, sin IGV)
            $table->decimal('tax_total', 12, 2);
            $table->decimal('total', 12, 2);
            $table->text('notes')->nullable();
            $table->enum('status', ['registrada', 'anulada'])->default('registrada')->index();
            $table->timestamps();

            $table->unique(['supplier_id', 'document_type', 'series', 'number']);
        });

        Schema::create('purchase_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->string('description');
            $table->unsignedInteger('quantity');
            $table->decimal('unit_cost', 12, 4); // valor unitario sin IGV
            $table->decimal('discount_percent', 5, 2)->default(0);
            $table->decimal('tax_rate', 5, 2)->default(18);
            $table->decimal('subtotal', 12, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('total', 12, 2);
            $table->timestamps();
        });

        // Kardex: cada entrada o salida de stock con su motivo y el saldo resultante.
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->constrained('product_variants')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 30)->index();
            $table->integer('quantity');
            $table->integer('stock_after');
            $table->decimal('unit_cost', 12, 4)->nullable();
            $table->nullableMorphs('source');
            $table->string('note')->nullable();
            $table->timestamps();

            $table->index(['variant_id', 'id']);
        });

        Schema::table('orders', function (Blueprint $table) {
            // Las ventas en tienda pueden no tener cliente registrado ni dirección de envío.
            $table->foreignId('user_id')->nullable()->change();
            $table->json('shipping_address')->nullable()->change();
            $table->string('channel', 10)->default('web')->after('id')->index();
            $table->foreignId('seller_id')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
            // Datos para el comprobante: tipo (boleta/factura), documento y nombre del cliente.
            $table->json('billing')->nullable()->after('shipping_address');
        });

        Schema::table('order_items', function (Blueprint $table) {
            // Costo del producto al momento de la venta, para calcular el margen.
            $table->decimal('unit_cost', 12, 4)->nullable()->after('unit_price');
        });

        Schema::table('payments', function (Blueprint $table) {
            // Efectivo entregado por el cliente en tienda (para calcular el vuelto).
            $table->decimal('received_amount', 10, 2)->nullable()->after('amount');
        });

        Schema::create('document_sequences', function (Blueprint $table) {
            $table->string('series', 4)->primary();
            $table->unsignedInteger('last_number')->default(0);
            $table->timestamps();
        });

        Schema::create('sale_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained()->restrictOnDelete();
            $table->enum('type', ['boleta', 'factura']);
            $table->string('series', 4);
            $table->unsignedInteger('number');
            $table->string('customer_doc_type', 10)->nullable();
            $table->string('customer_doc_number', 15)->nullable();
            $table->string('customer_name')->nullable();
            $table->string('customer_address')->nullable();
            $table->dateTime('issued_at')->index();
            $table->decimal('subtotal', 12, 2);
            $table->decimal('igv', 12, 2);
            $table->decimal('total', 12, 2);
            $table->enum('status', ['emitido', 'anulado'])->default('emitido');
            // Reservado para la integración con SUNAT (pendiente, aceptado, rechazado).
            $table->string('sunat_status', 20)->nullable();
            $table->timestamps();

            $table->unique(['series', 'number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sale_documents');
        Schema::dropIfExists('document_sequences');

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn('received_amount');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('unit_cost');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('seller_id');
            $table->dropColumn(['channel', 'billing']);
        });

        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('purchase_items');
        Schema::dropIfExists('purchases');
        Schema::dropIfExists('suppliers');

        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn('cost');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['cliente', 'super_admin'])->default('cliente')->change();
        });
    }
};
