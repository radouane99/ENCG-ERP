<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StudentResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid ?? $this->id,
            'student_number' => $this->student_number,
            'cne' => $this->cne,
            'massar_code' => $this->massar_code,
            'photo_url' => $this->photo_url ?? $this->photo_path,
            'enrollment_date' => $this->enrollment_date,
            'status' => $this->status,
            'filiere_id' => $this->filiere_id,
            'current_semester' => $this->current_semester ?? ($this->relationLoaded('latestPathway') ? $this->latestPathway?->current_semester : null),
            'first_name' => $this->first_name ?? ($this->relationLoaded('user') ? $this->user?->first_name : null),
            'last_name' => $this->last_name ?? ($this->relationLoaded('user') ? $this->user?->last_name : null),
            'first_name_ar' => $this->first_name_ar,
            'last_name_ar' => $this->last_name_ar,
            'email' => $this->email ?? ($this->relationLoaded('user') ? $this->user?->email : null),
            'academic_email' => $this->academic_email,
            'enote_decision' => $this->enote_decision,
            'first_enrollment_year' => $this->first_enrollment_year,
            'phone' => $this->phone ?? ($this->relationLoaded('user') ? $this->user?->phone : null),
            'cin' => $this->cin ?? ($this->relationLoaded('user') ? $this->user?->cin : null),
            'current_filiere' => $this->current_filiere ?? ($this->relationLoaded('latestPathway') ? $this->latestPathway?->filiere?->code : null),
            'current_group' => $this->current_group ?? ($this->relationLoaded('latestPathway') ? $this->latestPathway?->group?->name : null),
            'section' => ($this->relationLoaded('latestPathway') && $this->latestPathway?->group?->name && preg_match('/G(?:roupe)?\s*[.\-_]?\s*(\d+)/i', (string) $this->latestPathway->group->name, $m)) ? ('Section '.$m[1]) : null,
            'sub_group' => $this->relationLoaded('latestPathway') ? $this->latestPathway?->sub_group : ($this->sub_group ?? null),
            // Wrap the related user model in UserResource if it's loaded
            'user' => $this->whenLoaded('user', function () {
                if ($this->user && ! $this->user->relationLoaded('student')) {
                    $this->user->setRelation('student', $this->resource);
                }

                return new UserResource($this->user);
            }),
            'latest_pathway' => $this->whenLoaded('latestPathway', function () {
                return [
                    'id' => $this->latestPathway->id,
                    'current_semester' => $this->latestPathway->current_semester,
                    'academic_year_id' => $this->latestPathway->academic_year_id,
                    'group_id' => $this->latestPathway->group_id,
                    'group_name' => $this->latestPathway->group?->name,
                    'sub_group' => $this->latestPathway->sub_group,
                    'filiere' => $this->latestPathway->relationLoaded('filiere') ? [
                        'id' => $this->latestPathway->filiere?->id,
                        'name' => $this->latestPathway->filiere?->name,
                        'code' => $this->latestPathway->filiere?->code,
                    ] : null,
                ];
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
