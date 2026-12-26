<?php

namespace App\Services\Academic;

use Carbon\Carbon;

/**
 * Generates RFC 5545 .ics calendar files with 60-minute VALARM phone reminders
 * for student exams, professor surveillances, and session exam timetables.
 */
class ExamIcsExporter
{
    /**
     * @param  iterable<array{uid: string, summary: string, date: string, start_time: string, duration_minutes: int, location: string, description: string}>  $events
     */
    public function build(string $calendarName, iterable $events): string
    {
        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//ENCG Fes ERP//Exam Timetable//FR',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'X-WR-CALNAME:'.$this->escape($calendarName),
            'X-WR-TIMEZONE:Africa/Casablanca',
        ];

        $dtStamp = now()->utc()->format('Ymd\THis\Z');

        foreach ($events as $ev) {
            if (empty($ev['date']) || empty($ev['start_time'])) {
                continue;
            }
            $start = Carbon::parse($ev['date'].' '.substr($ev['start_time'], 0, 5), 'Africa/Casablanca');
            $end = $start->copy()->addMinutes(max(15, (int) ($ev['duration_minutes'] ?? 120)));

            $lines[] = 'BEGIN:VEVENT';
            $lines[] = 'UID:'.$ev['uid'].'@encg-fes.ac.ma';
            $lines[] = 'DTSTAMP:'.$dtStamp;
            $lines[] = 'DTSTART:'.$start->copy()->utc()->format('Ymd\THis\Z');
            $lines[] = 'DTEND:'.$end->copy()->utc()->format('Ymd\THis\Z');
            $lines[] = 'SUMMARY:'.$this->escape($ev['summary']);
            $lines[] = 'LOCATION:'.$this->escape($ev['location']);
            $lines[] = 'DESCRIPTION:'.$this->escape($ev['description']);
            $lines[] = 'BEGIN:VALARM';
            $lines[] = 'TRIGGER:-PT60M';
            $lines[] = 'ACTION:DISPLAY';
            $lines[] = 'DESCRIPTION:Rappel examen dans 1 heure — '.$this->escape($ev['summary']);
            $lines[] = 'END:VALARM';
            $lines[] = 'END:VEVENT';
        }

        $lines[] = 'END:VCALENDAR';

        return implode("\r\n", $lines)."\r\n";
    }

    private function escape(string $text): string
    {
        return str_replace(['\\', ';', ',', "\r\n", "\n", "\r"], ['\\\\', '\;', '\,', '\n', '\n', '\n'], $text);
    }
}
