<?php

return [

    // Proxies de confianza, separados por coma ("*" = el que conecta). Sin esto, detrás de un
    // proxy todos los clientes comparten IP y, por tanto, los límites de peticiones.
    'proxies' => env('TRUSTED_PROXIES'),

];
