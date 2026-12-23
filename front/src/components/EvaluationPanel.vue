<script setup lang="ts">
import { computed } from "vue";
import type { AnswerEvaluation, EvaluationVerdict } from "@/api/answers";
import GradeMark from "@/components/GradeMark.vue";
import { presentEvaluation } from "@/presentation/evaluationPresentation";

const props = defineProps<{ evaluation: AnswerEvaluation }>();
const labels: Record<EvaluationVerdict, string> = {
  CORRECT: "정답",
  PARTIALLY_CORRECT: "부분 정답",
  INCORRECT: "오답",
  NEEDS_REVIEW: "검토 필요",
};
const presentation = computed(() => presentEvaluation(
  props.evaluation.status,
  props.evaluation.verdict,
));
const providerResponseRejected = computed(() => props.evaluation.failureReason === "PROVIDER_RESPONSE_TOO_LARGE");
</script>

<template>
  <section class="evaluation-panel" :data-status="evaluation.status">
    <template v-if="presentation.kind === 'evaluating'">
      <p class="eyebrow">평가 중</p>
      <h2>답변을 살펴보고 있어요</h2>
      <p>페이지를 닫아도 평가는 계속됩니다. 다시 열면 현재 상태부터 확인합니다.</p>
    </template>
    <template v-else-if="presentation.kind === 'failed'">
      <p class="eyebrow">평가 실패</p>
      <h2>지금은 평가를 완료하지 못했어요</h2>
      <p>
        답변이 틀렸다는 뜻은 아닙니다. 답변 이력에서 원문을 확인한 뒤 새 답변으로 다시 제출해 주세요.
      </p>
      <small v-if="evaluation.failureReason">{{ evaluation.failureReason }}</small>
    </template>
    <template v-else-if="presentation.kind === 'review'">
      <p class="eyebrow">검토 필요</p>
      <h2>사람의 검토가 필요합니다</h2>
      <p v-if="providerResponseRejected">
        평가 서비스의 응답을 처리하지 못했습니다. 답변은 저장됐고 학습 상태에는 반영되지 않습니다.
      </p>
      <p v-else>근거가 충분하지 않거나 서로 충돌합니다. 학습 상태에는 반영되지 않습니다.</p>
      <small v-if="evaluation.failureReason && !providerResponseRejected">{{ evaluation.failureReason }}</small>
    </template>
    <template v-else>
      <p class="eyebrow">평가 결과</p>
      <h2 class="grade-heading">
        {{ presentation.label }}<template v-if="evaluation.score !== null"><span class="score-separator"> · </span><span class="grade-score">{{ evaluation.score }}점<svg viewBox="0 0 100 12" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M2 4C30 2 68 2 98 3M6 10C36 8 66 8 95 9" /></svg></span></template>
      </h2>
      <p v-if="evaluation.verdict === 'NEEDS_REVIEW'">
        근거가 충분하지 않아 사람의 검토가 필요합니다. 학습 상태에는 반영되지 않습니다.
      </p>
      <p v-if="evaluation.feedback">{{ evaluation.feedback }}</p>
      <ul v-if="evaluation.concepts.length" class="concept-results">
        <li v-for="concept in evaluation.concepts" :key="concept.conceptId">
          <span class="mark-slot"><GradeMark status="EVALUATED" :verdict="concept.verdict" /></span>
          <strong>{{ concept.conceptName }} · {{ labels[concept.verdict] }}</strong>
          <span v-if="concept.feedback">{{ concept.feedback }}</span>
        </li>
      </ul>
      <section v-if="evaluation.strengths?.length">
        <h3>잘 설명한 점</h3>
        <ul><li v-for="strength in evaluation.strengths" :key="strength">{{ strength }}</li></ul>
      </section>
      <section v-if="evaluation.omissions?.length">
        <h3>빠진 점</h3>
        <ul><li v-for="omission in evaluation.omissions" :key="omission">{{ omission }}</li></ul>
      </section>
      <section v-if="evaluation.misconceptions?.length">
        <h3>바로잡을 점</h3>
        <ul><li v-for="misconception in evaluation.misconceptions" :key="misconception">{{ misconception }}</li></ul>
      </section>
      <section v-if="evaluation.evidence?.length" class="evaluation-evidence">
        <h3>판정 근거</h3>
        <article v-for="evidence in evaluation.evidence" :key="evidence.chunkId">
          <strong>
            {{ evidence.documentTitle }} · v{{ evidence.documentVersion }} ·
            {{ evidence.startOffset }}–{{ evidence.endOffset }}
          </strong>
          <p>{{ evidence.content }}</p>
        </article>
      </section>
    </template>
  </section>
</template>
