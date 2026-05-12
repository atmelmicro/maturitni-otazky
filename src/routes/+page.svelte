<script lang="ts">
	import { getAllPreparedQuestions, type PreparedQuestion } from '$lib/questions/index';
	import { loadProgress, saveProgress, resetProgress, type ProgressData } from '$lib/storage';
	import { onMount } from 'svelte';

	const allQuestions = getAllPreparedQuestions();

	let progress: ProgressData = $state(loadProgress());
	let selectedAnswer = $state(-1);
	let showExplanation = $state(false);
	let currentQuestion = $state<PreparedQuestion | null>(null);
	let showStats = $state(false);
	let showOverview = $state(false);

	let remainingQuestions = $state<PreparedQuestion[]>([]);
	let answerHistoryRich = $state<{ question: PreparedQuestion; record: import('$lib/storage').AnswerRecord }[]>([]);

	let topicStats = $derived.by(() => {
		const map = new Map<string, { total: number; correct: number; wrong: number }>();
		for (const q of allQuestions) {
			const t = q.topic;
			if (!map.has(t)) map.set(t, { total: 0, correct: 0, wrong: 0 });
			const s = map.get(t)!;
			s.total++;
			if (progress.correct.includes(q.uniqueId)) s.correct++;
			if (progress.wrong.includes(q.uniqueId)) s.wrong++;
		}
		return Array.from(map.entries()).map(([topic, stats]) => ({ topic, ...stats }));
	});

	let answered = $derived(progress.correct.length + progress.wrong.length);
	let correctCount = $derived(progress.correct.length);
	let wrongCount = $derived(progress.wrong.length);

	function shuffle<T>(arr: T[]): T[] {
		const a = [...arr];
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	}

	function buildRichHistory() {
		answerHistoryRich = progress.answerHistory
			.map((rec) => {
				const q = allQuestions.find((q) => q.uniqueId === rec.uniqueId);
				return q ? { question: q, record: rec } : null;
			})
			.filter(Boolean) as { question: PreparedQuestion; record: import('$lib/storage').AnswerRecord }[];
	}

	function getNextWrongQuestion(): PreparedQuestion | null {
		const now = Date.now();
		const wrongQs = progress.wrong
			.filter((id) => {
				const last = progress.lastWrongTime[id] || 0;
				return now - last > 3 * 60 * 1000;
			})
			.map((id) => allQuestions.find((q) => q.uniqueId === id))
			.filter(Boolean) as PreparedQuestion[];
		if (wrongQs.length === 0) return null;
		return shuffle(wrongQs)[0];
	}

	function getNextRandomQuestion(): PreparedQuestion | null {
		if (remainingQuestions.length === 0) return null;
		return remainingQuestions[0];
	}

	function pickNextQuestion(): PreparedQuestion | null {
		const wrongQ = getNextWrongQuestion();
		if (wrongQ) {
			progress.mode = 'wrong';
			return wrongQ;
		}

		progress.mode = 'all';
		const next = getNextRandomQuestion();
		if (next) {
			remainingQuestions = remainingQuestions.slice(1);
		}
		return next;
	}

	function nextQuestion() {
		selectedAnswer = -1;
		showExplanation = false;
		const next = pickNextQuestion();
		currentQuestion = next;
		saveProgress(progress);
	}

	function selectAnswer(index: number) {
		if (showExplanation) return;
		selectedAnswer = index;
		showExplanation = true;

		const isCorrect = index === currentQuestion!.correct;
		if (isCorrect) {
			if (!progress.correct.includes(currentQuestion!.uniqueId)) {
				progress.correct.push(currentQuestion!.uniqueId);
			}
			progress.wrong = progress.wrong.filter((id) => id !== currentQuestion!.uniqueId);
		} else {
			if (!progress.wrong.includes(currentQuestion!.uniqueId)) {
				progress.wrong.push(currentQuestion!.uniqueId);
			}
			progress.lastWrongTime[currentQuestion!.uniqueId] = Date.now();
		}

		// Record answer history
		progress.answerHistory = progress.answerHistory.filter((h) => h.uniqueId !== currentQuestion!.uniqueId);
		progress.answerHistory.push({
			uniqueId: currentQuestion!.uniqueId,
			selectedAnswer: index,
			correctAnswer: currentQuestion!.correct,
			isCorrect,
			answeredAt: Date.now()
		});

		saveProgress(progress);
		buildRichHistory();
	}

	function handleReset() {
		resetProgress();
		progress = loadProgress();
		selectedAnswer = -1;
		showExplanation = false;
		currentQuestion = null;
		showStats = false;
		showOverview = false;
		const doneIds = new Set([...progress.correct, ...progress.wrong]);
		remainingQuestions = shuffle(allQuestions.filter((q) => !doneIds.has(q.uniqueId)));
	}

	onMount(() => {
		const doneIds = new Set([...progress.correct, ...progress.wrong]);
		remainingQuestions = shuffle(allQuestions.filter((q) => !doneIds.has(q.uniqueId)));
		buildRichHistory();
		nextQuestion();
	});
</script>

<div class="quiz-container">
	<header class="header">
		<h1>📚 Maturitní otázky – Učení</h1>
		<div class="header-controls">
			<span class="stats-badge" class:active={showStats} onclick={() => (showStats = !showStats, showOverview = false)} role="button" tabindex="0" onkeydown={(e) => e.key === 'Enter' && (showStats = !showStats, showOverview = false)}>
				📊 Témata
			</span>
			<span class="stats-badge overview-badge" class:active={showOverview} onclick={() => (showOverview = !showOverview, showStats = false, buildRichHistory())} role="button" tabindex="0" onkeydown={(e) => e.key === 'Enter' && (showOverview = !showOverview, showStats = false, buildRichHistory())}>
				📋 Přehled ({answered})
			</span>
			<span class="counter-badge">
				✅ {correctCount} | ❌ {wrongCount} | 📝 {answered}/{allQuestions.length}
			</span>
			<button class="reset-btn" onclick={handleReset}>🔄 Reset</button>
		</div>
	</header>

	{#if showStats}
		<div class="stats-panel">
			<h2>Statistiky podle témat</h2>
			<div class="topic-stats-grid">
				{#each topicStats as ts}
					<div class="topic-stat-item" class:done={ts.total === ts.correct + ts.wrong}>
						<div class="topic-name">{ts.topic}</div>
						<div class="topic-numbers">
							<span class="correct-num">✅ {ts.correct}</span>
							<span class="wrong-num">❌ {ts.wrong}</span>
							<span class="total-num">📝 {ts.total}</span>
						</div>
						<div class="progress-bar">
							<div class="progress-fill" style="width: {((ts.correct + ts.wrong) / ts.total) * 100}%"></div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	{#if showOverview}
		<div class="overview-panel">
			<h2>Přehled zodpovězených otázek ({answerHistoryRich.length})</h2>
			{#if answerHistoryRich.length === 0}
				<p class="empty-overview">Zatím žádné zodpovězené otázky.</p>
			{:else}
				<div class="overview-grid">
					{#each answerHistoryRich as item}
						<div class="overview-item" class:is-correct={item.record.isCorrect} class:is-wrong={!item.record.isCorrect}>
							<div class="overview-header">
								<span class="overview-topic">{item.question.topic}</span>
								{#if item.record.isCorrect}
									<span class="mini-badge correct-mini">✅</span>
								{:else}
									<span class="mini-badge wrong-mini">❌</span>
								{/if}
							</div>
							<div class="overview-question">{item.question.question}</div>
							<div class="overview-answers">
								<div class="overview-answer">
									Tvoje odpověď: <strong>{String.fromCharCode(65 + item.record.selectedAnswer)}</strong> – {item.question.answers[item.record.selectedAnswer]}
								</div>
								{#if !item.record.isCorrect}
									<div class="overview-answer correct-line">
										Správná: <strong>{String.fromCharCode(65 + item.record.correctAnswer)}</strong> – {item.question.answers[item.record.correctAnswer]}
									</div>
								{/if}
							</div>
							<div class="overview-explanation">{item.question.explanation}</div>
							<div class="overview-time">{new Date(item.record.answeredAt).toLocaleString('cs-CZ')}</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	{#if currentQuestion}
		<div class="question-card">
			<div class="topic-label">{currentQuestion.topic}</div>
			{#if progress.mode === 'wrong'}
				<div class="retry-badge">🔄 Opakování chybné otázky</div>
			{/if}
			<div class="remaining-info">Zbývá: {remainingQuestions.length} otázek</div>

			<h2 class="question-text">{currentQuestion.question}</h2>

			<div class="answers">
				{#each currentQuestion.answers as answer, i}
					<button
						class="answer-btn"
						class:selected={selectedAnswer === i}
						class:correct={showExplanation && i === currentQuestion.correct}
						class:wrong={showExplanation && selectedAnswer === i && i !== currentQuestion.correct}
						disabled={showExplanation}
						onclick={() => selectAnswer(i)}
					>
						<span class="answer-letter">{String.fromCharCode(65 + i)}</span>
						<span class="answer-text">{answer}</span>
					</button>
				{/each}
			</div>

			{#if showExplanation}
				<div class="explanation">
					<div class="explanation-header">
						{#if selectedAnswer === currentQuestion.correct}
							<span class="correct-badge">✅ Správně!</span>
						{:else}
							<span class="wrong-badge">❌ Špatně! Správná odpověď je: <strong>{String.fromCharCode(65 + currentQuestion.correct)}</strong></span>
						{/if}
					</div>
					<p class="explanation-text">{currentQuestion.explanation}</p>
					<button class="next-btn" onclick={nextQuestion}>
						Další otázka →
					</button>
				</div>
			{/if}
		</div>
	{:else if !showOverview && !showStats}
		<div class="done-card">
			<h2>🎉 Všechny otázky zodpovězeny!</h2>
			<p>Správně: ✅ {correctCount} | Špatně: ❌ {wrongCount} | Celkem: 📝 {allQuestions.length}</p>
			{#if wrongCount > 0}
				<p class="wrong-hint">Špatné otázky se za chvíli znovu objeví k procvičení.</p>
				<button class="next-btn" onclick={nextQuestion}>Zkusit špatné otázky</button>
			{/if}
			<button class="reset-btn" onclick={handleReset}>🔄 Začít znovu</button>
		</div>
	{/if}
</div>

<style>
	.quiz-container {
		max-width: 800px;
		margin: 0 auto;
		padding: 20px;
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
	}

	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 24px;
		flex-wrap: wrap;
		gap: 8px;
	}

	.header h1 {
		font-size: 1.5rem;
		margin: 0;
		width: 100%;
	}

	.header-controls {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}

	.stats-badge {
		background: #f0f0f0;
		padding: 6px 14px;
		border-radius: 20px;
		font-size: 0.85rem;
		cursor: pointer;
		transition: all 0.2s;
		border: 2px solid transparent;
	}

	.stats-badge:hover {
		background: #e0e0e0;
	}

	.stats-badge.active {
		background: #d0d0d0;
		border-color: #888;
	}

	.overview-badge {
		background: #e8f0fe;
		color: #1a73e8;
	}

	.overview-badge:hover {
		background: #d2e3fc;
	}

	.overview-badge.active {
		background: #c6dafc;
		border-color: #1a73e8;
	}

	.counter-badge {
		background: #f0f0f0;
		padding: 6px 14px;
		border-radius: 20px;
		font-size: 0.85rem;
	}

	.reset-btn {
		background: #fff;
		border: 1px solid #ccc;
		padding: 6px 14px;
		border-radius: 20px;
		cursor: pointer;
		font-size: 0.85rem;
		transition: all 0.2s;
	}

	.reset-btn:hover {
		background: #fee;
		border-color: #faa;
	}

	.stats-panel, .overview-panel {
		background: #f8f9fa;
		border-radius: 12px;
		padding: 20px;
		margin-bottom: 24px;
		max-height: 400px;
		overflow-y: auto;
	}

	.stats-panel h2, .overview-panel h2 {
		margin: 0 0 16px 0;
		font-size: 1.1rem;
		position: sticky;
		top: 0;
		background: #f8f9fa;
		padding-bottom: 8px;
	}

	.empty-overview {
		text-align: center;
		color: #999;
		padding: 20px;
	}

	.topic-stats-grid, .overview-grid {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.topic-stat-item {
		background: white;
		padding: 10px 14px;
		border-radius: 8px;
		border: 1px solid #e0e0e0;
	}

	.topic-stat-item.done {
		opacity: 0.6;
	}

	.topic-name {
		font-size: 0.85rem;
		font-weight: 600;
		margin-bottom: 4px;
	}

	.topic-numbers {
		font-size: 0.8rem;
		display: flex;
		gap: 12px;
		margin-bottom: 6px;
	}

	.progress-bar {
		height: 4px;
		background: #e0e0e0;
		border-radius: 2px;
	}

	.progress-fill {
		height: 100%;
		background: #4caf50;
		border-radius: 2px;
		transition: width 0.3s;
	}

	.overview-item {
		background: white;
		padding: 14px;
		border-radius: 8px;
		border: 1px solid #e0e0e0;
		border-left: 4px solid #e0e0e0;
	}

	.overview-item.is-correct {
		border-left-color: #4caf50;
	}

	.overview-item.is-wrong {
		border-left-color: #f44336;
	}

	.overview-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 6px;
	}

	.overview-topic {
		font-size: 0.8rem;
		background: #e8f0fe;
		color: #1a73e8;
		padding: 2px 10px;
		border-radius: 12px;
		font-weight: 600;
	}

	.mini-badge {
		font-size: 1rem;
	}

	.overview-question {
		font-size: 0.95rem;
		font-weight: 600;
		margin-bottom: 8px;
		line-height: 1.4;
	}

	.overview-answers {
		font-size: 0.85rem;
		margin-bottom: 8px;
	}

	.overview-answer {
		margin-bottom: 2px;
	}

	.correct-line {
		color: #2e7d32;
	}

	.overview-explanation {
		font-size: 0.82rem;
		color: #555;
		line-height: 1.5;
		margin-bottom: 4px;
		padding: 8px;
		background: #f8f9fa;
		border-radius: 6px;
	}

	.overview-time {
		font-size: 0.75rem;
		color: #999;
	}

	.question-card {
		background: white;
		border: 1px solid #e0e0e0;
		border-radius: 16px;
		padding: 32px;
	}

	.topic-label {
		display: inline-block;
		background: #e8f0fe;
		color: #1a73e8;
		padding: 4px 12px;
		border-radius: 20px;
		font-size: 0.85rem;
		font-weight: 600;
		margin-bottom: 12px;
	}

	.retry-badge {
		display: inline-block;
		background: #fff3e0;
		color: #e65100;
		padding: 4px 12px;
		border-radius: 20px;
		font-size: 0.85rem;
		font-weight: 600;
		margin-bottom: 12px;
		margin-left: 8px;
	}

	.remaining-info {
		display: inline-block;
		font-size: 0.85rem;
		color: #666;
		margin-left: 8px;
	}

	.question-text {
		font-size: 1.2rem;
		line-height: 1.6;
		margin: 16px 0 24px 0;
	}

	.answers {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.answer-btn {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 20px;
		background: #f8f9fa;
		border: 2px solid #e0e0e0;
		border-radius: 12px;
		cursor: pointer;
		font-size: 1rem;
		transition: all 0.2s;
	}

	.answer-btn:hover:not(:disabled) {
		background: #e8f0fe;
		border-color: #1a73e8;
	}

	.answer-btn.selected {
		background: #e8f0fe;
		border-color: #1a73e8;
	}

	.answer-btn.correct {
		background: #e8f5e9;
		border-color: #4caf50;
	}

	.answer-btn.wrong {
		background: #ffebee;
		border-color: #f44336;
	}

	.answer-btn:disabled {
		cursor: default;
	}

	.answer-letter {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: #e0e0e0;
		font-weight: 700;
		font-size: 0.9rem;
		flex-shrink: 0;
	}

	.answer-btn.selected .answer-letter {
		background: #1a73e8;
		color: white;
	}

	.answer-btn.correct .answer-letter {
		background: #4caf50;
		color: white;
	}

	.answer-btn.wrong .answer-letter {
		background: #f44336;
		color: white;
	}

	.explanation {
		margin-top: 24px;
		padding: 20px;
		background: #f8f9fa;
		border-radius: 12px;
		border-left: 4px solid #1a73e8;
	}

	.explanation-header {
		margin-bottom: 12px;
	}

	.correct-badge {
		color: #2e7d32;
		font-weight: 700;
		font-size: 1.1rem;
	}

	.wrong-badge {
		color: #c62828;
		font-weight: 700;
		font-size: 1.1rem;
	}

	.explanation-text {
		margin: 0 0 16px 0;
		line-height: 1.7;
		color: #333;
	}

	.next-btn {
		width: 100%;
		padding: 14px;
		background: #1a73e8;
		color: white;
		border: none;
		border-radius: 12px;
		font-size: 1.1rem;
		font-weight: 600;
		cursor: pointer;
		transition: background 0.2s;
		margin-top: 8px;
	}

	.next-btn:hover {
		background: #1557b0;
	}

	.done-card {
		text-align: center;
		padding: 48px 32px;
		background: white;
		border: 1px solid #e0e0e0;
		border-radius: 16px;
	}

	.done-card h2 {
		margin: 0 0 12px 0;
	}

	.done-card p {
		font-size: 1.1rem;
		margin: 8px 0;
	}

	.wrong-hint {
		color: #e65100;
		font-style: italic;
	}

	.done-card .next-btn,
	.done-card .reset-btn {
		margin-top: 16px;
	}

	.done-card .reset-btn {
		display: block;
		width: 100%;
	}
</style>
