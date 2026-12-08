<?php
// Neon Speed replay upload: POST {"id": <feedback id>, "data": "<base64 of gzipped replay JSON>"} (src/ui/replayUpload.ts).
// Accepted only for a feedback message sent from the same client address in the last 10 minutes, once per message,
// at most 1 MB. Stored in feedback_replay; the owner downloads it with scripts/fetch-replay.sh and re-runs it in Node.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX = 1000000;

function fail(int $code, string $msg): never
{
    http_response_code($code);
    echo json_encode(['error' => $msg]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'POST only');
}
$raw = file_get_contents('php://input', false, null, 0, MAX + 200);
$b = json_decode($raw === false ? '' : $raw, true);
if (!is_array($b) || !is_int($b['id'] ?? null) || !is_string($b['data'] ?? null)) {
    fail(400, 'bad body');
}
$id = $b['id'];
$data = $b['data'];
if ($id <= 0 || strlen($data) < 100 || strlen($data) > MAX || !preg_match('/^[A-Za-z0-9+\/]+={0,2}$/', $data)) {
    fail(400, 'bad replay');
}
$gz = base64_decode($data, true);
if ($gz === false || substr($gz, 0, 2) !== "\x1f\x8b") {
    fail(400, 'not gzip');
}

$cfg = require '/etc/neonspeed/db.php';
try {
    $pdo = new PDO($cfg['dsn'], $cfg['user'], $cfg['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]);
    $ip = substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . 'neonspeed'), 0, 16);
    $q = $pdo->prepare('SELECT id FROM feedback WHERE id = ? AND ip_hash = ? AND created > NOW() - INTERVAL 10 MINUTE');
    $q->execute([$id, $ip]);
    if (!$q->fetch()) {
        fail(403, 'no matching message');
    }
    $ins = $pdo->prepare('INSERT IGNORE INTO feedback_replay (feedback_id, bytes, data) VALUES (?, ?, ?)');
    $ins->execute([$id, strlen($data), $data]);
    if ($ins->rowCount() === 0) {
        fail(409, 'already attached');
    }
} catch (Throwable $e) {
    error_log('neonspeed replay: ' . $e->getMessage());
    fail(503, 'could not store the replay');
}
echo json_encode(['ok' => true]);
