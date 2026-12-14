<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('/', function () {
    return view('welcome');
});

// Fallback public storage responder for Windows/Docker bind-mounts where symlinks may break
Route::get('/storage/{path}', function (string $path) {
    if ($path === '' || str_contains($path, '..') || str_contains($path, "\0")) {
        abort(404);
    }
    $cleanPath = ltrim($path, '/');
    if (! Storage::disk('public')->exists($cleanPath)) {
        abort(404);
    }

    return Storage::disk('public')->response($cleanPath, null, [
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*');

Route::get('/verify/document/{token}', function (string $token) {
    $frontendUrl = rtrim(config('app.frontend_url') ?: env('FRONTEND_URL', 'http://localhost:5173'), '/');

    return redirect("{$frontendUrl}/verify/document/{$token}");
});
