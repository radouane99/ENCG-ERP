<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Settings — Optimized for High-Speed ENCG Fès PDF Generation
    |--------------------------------------------------------------------------
    */
    'show_warnings' => false,
    'public_path' => null,
    'convert_entities' => true,

    'options' => [
        // Use container-local /tmp for font cache so DomPDF never blocks on host bind-mount I/O
        'font_dir' => env('DOMPDF_FONT_DIR', sys_get_temp_dir().'/encg_dompdf_fonts'),
        'font_cache' => env('DOMPDF_FONT_CACHE', sys_get_temp_dir().'/encg_dompdf_fonts'),
        'temp_dir' => sys_get_temp_dir(),
        'chroot' => realpath(base_path()),

        'allowed_protocols' => [
            'data://' => ['rules' => []],
            'file://' => ['rules' => []],
            'http://' => ['rules' => []],
            'https://' => ['rules' => []],
        ],

        'artifactPathValidation' => null,
        'log_output_file' => null,

        // Core-14 Helvetica renders ~16x faster & 20x smaller for French/Latin docs (DejaVu Sans only when explicitly needed for Arabic)
        'enable_font_subsetting' => false,
        'pdf_backend' => 'CPDF',
        'default_media_type' => 'screen',
        'default_paper_size' => 'a4',
        'default_paper_orientation' => 'portrait',
        'default_font' => 'Helvetica',
        'dpi' => 96,
        'enable_php' => false,
        'enable_javascript' => false,
        'enable_remote' => false,
        'allowed_remote_hosts' => null,
        'font_height_ratio' => 1.1,
        'enable_html5_parser' => true,
    ],
];
