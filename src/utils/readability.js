// Flesch-Kincaid grade level. Text with no sentence endings counts as one huge sentence and
// scores in the hundreds, so past 100 words a sentence there is no grade to give.
export function gradeLevel(wordsPerSentence, syllablesPerWord) {
  if (wordsPerSentence > 100) return null
  return Math.max(0, 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59)
}
