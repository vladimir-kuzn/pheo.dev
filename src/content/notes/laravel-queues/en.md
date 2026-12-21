---
title: "Laravel Queues: Jobs, Queues, Workers and Supervisor"
description: "The core components of Laravel queues, with examples of jobs, Redis configuration, workers and Supervisor."
publishedAt: 2024-07-29
updatedAt: null
tags: [PHP, Laravel, Redis, Queues, Supervisor]
draft: false
translated: true
---

Laravel runs tasks using its queue mechanism, which allows jobs to be performed asynchronously in the background. This is useful for lengthy operations such as sending email, processing files or integrating with external APIs that should not block the application's main execution flow.

## Core components {#components}

1. **Jobs**: Classes containing the logic for a task. Jobs are created using `php artisan make:job` and implement a `handle` method that contains their main logic.
2. **Queues**: Queues store jobs until they are executed. Laravel supports several queue drivers, including Redis, Beanstalkd, Amazon SQS and a database driver.
3. **Workers**: Processes that retrieve jobs from queues and execute them. They are started with `php artisan queue:work`.
4. **Supervisor**: A system process that keeps workers running and restarts them if they fail.

**How the components interact:**

- Jobs are created and added to queues.
- Workers retrieve jobs from queues and execute them.
- Supervisor keeps workers running reliably by restarting them when necessary.

## 1. Jobs {#jobs}

Jobs are classes representing units of work to be performed. They contain code that will run in the background.

**Key points:**

- Jobs are created using `php artisan make:job`.
- They implement a `handle` method containing the execution logic.
- Jobs can use traits such as `Queueable` (for managing queues), `SerializesModels` (for safely serializing Eloquent models) and others.

**Example:**

```php
namespace App\Jobs;

use Mail;
use App\Mail\SendEmailMailable;
use Illuminate\Bus\Queueable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;

class SendEmail implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $email;

    public function __construct($email)
    {
        $this->email = $email;
    }

    public function handle()
    {
        Mail::to($this->email)->send(new SendEmailMailable());
    }
}
```

In this example, the `SendEmail` job sends an email. The class uses various traits for working with queues and serialization.

## 2. Queues {#queues}

Queues store jobs until they are executed. They enable asynchronous execution without blocking the application's main execution flow.

**Key points:**

- Laravel supports numerous drivers, including database, redis, beanstalkd and sqs.
- Queues are configured through `config/queue.php` or environment variables.
- Laravel can use multiple queues, each serving different types of jobs.

**Configuration example:**

```php
return [
    'default' => env('QUEUE_CONNECTION', 'sync'),
    'connections' => [
        'redis' => [
            'driver' => 'redis',
            'connection' => 'default',
            'queue' => env('REDIS_QUEUE', 'default'),
            'retry_after' => 90,
            'block_for' => null,
        ],
    ],
    // ... other settings
];
```

## 3. Workers {#workers}

Workers retrieve jobs from queues and execute them. They are necessary for processing queued jobs.

**Key points:**

- Workers are started using `php artisan queue:work`.
- Worker settings can include the number of processes, waiting time and number of attempts.
- Workers can run in the background and process jobs asynchronously.

**Starting a worker:**

```bash
php artisan queue:work redis --queue=emails
```

This worker processes jobs from the emails queue using the redis driver.

## 4. Supervisor {#supervisor}

Supervisor is a system process that manages and monitors workers. It keeps workers running and restarts them if they fail.

**Key points:**

- Supervisor is not part of Laravel, but it is often used to manage Laravel workers on a server.
- It can start, restart and monitor workers automatically.
- Supervisor uses configuration files that describe how processes are launched.

**Supervisor configuration example:**

File `/etc/supervisor/conf.d/laravel-worker.conf`:

```ini
[program:laravel-worker]
process_name=%(program_name)s_%(process_num)02d
command=php /path-to-your-project/artisan queue:work --sleep=3 --tries=3
autostart=true
autorestart=true
user=your-username
numprocs=8
redirect_stderr=true
stdout_logfile=/path-to-your-project/worker.log
```

This file configures Supervisor to run eight worker processes that process jobs.

*English translation of five messages originally published in the notes.pheo.dev Telegram channel on 29 July 2024. Examples reflect the original publication.*
