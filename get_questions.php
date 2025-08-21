<?php
header("Content-Type: application/json; charset=UTF-8");

$host = "localhost";
$user = "root";  // الافتراضي في XAMPP
$pass = "";
$dbname = "quiz-app";

$conn = new mysqli($host, $user, $pass, $dbname);
if ($conn->connect_error) {
    die(json_encode(["error" => "Database connection failed"]));
}

// نجيب 10 أسئلة عشوائية (تنجم تغيّر LIMIT)
$sql = "SELECT * FROM questions ORDER BY RAND() LIMIT 30";
$result = $conn->query($sql);

$questions = [];
while ($row = $result->fetch_assoc()) {
    $questions[] = [
        "category" => $row["category"],
        "question" => $row["question"],
        "options" => [$row["option1"], $row["option2"], $row["option3"]],
        "correct" => intval($row["correct"])
    ];
}

echo json_encode($questions, JSON_UNESCAPED_UNICODE);
$conn->close();
?>
