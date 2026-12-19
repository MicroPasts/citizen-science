<?php

namespace App\Notifications;

use App\Models\Badge;
use App\Models\BadgeAssertion;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class BadgeAwardedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public Badge $badge,
        public BadgeAssertion $assertion
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $assertionUrl = url("/api/v1/openbadges/assertions/{$this->assertion->uuid}.json");
        $settingsUrl = route('settings.security');
        $name = $this->badge->translated('name');

        return (new MailMessage)
            ->subject(__('notifications.badge_awarded.subject', ['badge' => $name]))
            ->greeting(__('notifications.badge_awarded.greeting', ['name' => $notifiable->name ?? '']))
            ->line(__('notifications.badge_awarded.intro', ['badge' => $name]))
            ->line($this->badge->translated('description'))
            ->action(__('notifications.badge_awarded.action'), $assertionUrl)
            ->line(__('notifications.badge_awarded.manage_preferences', ['url' => $settingsUrl]));
    }
}
