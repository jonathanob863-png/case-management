/**
 * Migration: Add tags and difficulty columns to training_quiz_questions.
 * - tags: JSON array of string tags for categorization (e.g., ["policy", "compliance"])
 * - difficulty: enum "easy" | "medium" | "hard"
 */
import { rawExecute, rawQuery } from "../rawDb";

export async function addQuizQuestionMetadata() {
  const label = "[Migration] addQuizQuestionMetadata";

  // Check if columns already exist
  const cols = await rawQuery<{ Field: string }>(
    "SHOW COLUMNS FROM training_quiz_questions"
  ).catch(() => []);

  const colNames = cols.map((c) => c.Field);

  if (!colNames.includes("tags")) {
    console.log(`${label} Adding 'tags' column...`);
    await rawExecute(
      "ALTER TABLE training_quiz_questions ADD COLUMN tags JSON DEFAULT NULL"
    );
  }

  if (!colNames.includes("difficulty")) {
    console.log(`${label} Adding 'difficulty' column...`);
    await rawExecute(
      "ALTER TABLE training_quiz_questions ADD COLUMN difficulty ENUM('easy','medium','hard') DEFAULT 'medium'"
    );
  }

  console.log(`${label} Done.`);
}
