<?php

return [
    // Enforced automatically in production (override via ENFORCE_2FA_STRICT=false during initial rollout if needed).
    'enforce_2fa_strict' => filter_var(
        env('ENFORCE_2FA_STRICT', env('APP_ENV', 'local') === 'production'),
        FILTER_VALIDATE_BOOLEAN
    ),
];
