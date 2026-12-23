<script setup lang="ts">
import { computed } from "vue";
import type { EvaluationStatus, EvaluationVerdict } from "@/api/answers";
import { presentEvaluation } from "@/presentation/evaluationPresentation";

const props = defineProps<{
  status: EvaluationStatus;
  verdict: EvaluationVerdict | null;
  animated?: boolean;
}>();

type Mark = { shape: string; path: string };
// 한국 시험지의 채점 관례: 맞으면 동그라미, 일부만 맞으면 세모, 틀리면 빗금.
const marks: Partial<Record<EvaluationVerdict, Mark>> = {
  CORRECT: { shape: "circle", path: "M35 9C22 5 8 13 7 26c-1 12 10 17 20 16 11-1 17-9 16-19C42 13 33 7 21 9" },
  PARTIALLY_CORRECT: { shape: "triangle", path: "M26 7C20 18 12 30 6 41c13-2 25-2 38-1C38 29 31 18 24 8" },
  INCORRECT: { shape: "slash", path: "M41 6C31 17 19 31 8 43" },
};
const mark = computed(() =>
  presentEvaluation(props.status, props.verdict).kind === "result" && props.verdict
    ? marks[props.verdict]
    : undefined,
);
</script>

<template>
  <svg v-if="mark" class="grade-mark" :class="{ 'is-drawing': animated }" :data-mark="mark.shape"
    viewBox="0 0 50 50" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="mark.path" pathLength="1" />
  </svg>
</template>
