<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteContentTranslation extends Model
{
    protected $fillable = [
        'key',
        'locale',
        'value',
        'updated_by',
    ];
}
