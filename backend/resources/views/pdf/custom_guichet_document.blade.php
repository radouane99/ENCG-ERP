@extends('pdf.layouts.pdf_master')

@section('title', ($documentTitle ?? 'Document Officiel') . ' — ENCG Fès')

@section('styles')
<style>
    .doc-title-container {
        text-align: center;
        margin: 10px 0 18px 0;
        page-break-inside: avoid;
    }
    .doc-title {
        font-size: 14.5pt;
        font-weight: 900;
        color: #1a3673;
        letter-spacing: 1.5px;
        text-transform: uppercase;
        border-bottom: 2.5px solid #1a3673;
        display: inline-block;
        padding-bottom: 4px;
    }
    .doc-ref {
        font-size: 8pt;
        color: #64748b;
        margin-top: 4px;
    }
    .student-box {
        width: 100%;
        border-collapse: collapse;
        margin: 12px 0 16px 0;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
    }
    .student-box td {
        padding: 6px 10px;
        font-size: 8.8pt;
        border-bottom: 1px solid #e2e8f0;
    }
    .student-box .label {
        width: 30%;
        font-weight: bold;
        color: #1a3673;
    }
    .custom-body {
        font-size: 9.8pt;
        line-height: 1.75;
        color: #1e293b;
        text-align: justify;
        white-space: pre-line;
        margin: 14px 0 18px 0;
    }
</style>
@endsection

@section('content')
<div class="doc-title-container">
    <div class="doc-title">{{ $documentTitle ?? 'Document Administratif Officiel' }}</div>
    @if(!empty($trackingCode))
        <div class="doc-ref">Réf. : {{ $trackingCode }}</div>
    @endif
</div>

<table class="student-box">
    <tr>
        <td class="label">Nom &amp; Prénom :</td>
        <td><strong>{{ $studentName ?? '—' }}</strong></td>
    </tr>
    <tr>
        <td class="label">Code Massar / CNE :</td>
        <td>{{ $cne ?? '—' }}</td>
    </tr>
    <tr>
        <td class="label">Filière / Niveau :</td>
        <td>{{ $filiere ?? '—' }}</td>
    </tr>
    <tr>
        <td class="label">Année Universitaire :</td>
        <td><strong>{{ $year ?? date('Y') }}</strong></td>
    </tr>
</table>

<div class="custom-body">{{ $customBodyText ?? '' }}</div>
@endsection
