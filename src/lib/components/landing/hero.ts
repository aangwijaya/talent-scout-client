export const HERO = {
	question: 'A report page got slow after a release. How did you find the cause?',
	answer:
		'I ran EXPLAIN ANALYZE before touching anything. The filter used customer and date with no matching index, so it was a sequential scan over 40 million rows. A composite index fixed it.',
	criterion: 'System design',
	score: 4
};
