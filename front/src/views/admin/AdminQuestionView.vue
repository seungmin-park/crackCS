<script setup lang="ts">
import RequestFailure from "@/components/RequestFailure.vue";
import { presentRequestError, type RequestErrorPresentation } from "@/presentation/requestErrorPresentation";

import {
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from "vue";
import {
  useRoute,
  useRouter
} from "vue-router";

import {
  fetchAdminQuestions,
  type AdminQuestionSummary
} from "@/api/admin/questions";
import {
  fetchConcepts,
  type Concept
} from "@/api/admin/concepts";
import {
  fetchTopics,
  type Topic
} from "@/api/admin/topics";
import type {
  ContentStatus
} from "@/api/admin/types";
import AdminFeedback from "@/components/AdminFeedback.vue";
import AdminPagination from "@/components/AdminPagination.vue";
import {
  useAdminQuestionEditor
} from "@/composables/useAdminQuestionEditor";
import {
  ADMIN_PAGE_SIZE,
  fetchAllPages,
  normalizedPage,
  queryPage,
  queryStringValue,
  replaceAdminQuery,
  updateAdminQuery
} from "./adminPagination";

const route = useRoute();
const router = useRouter();

const topics = ref<Topic[]>([]);
const concepts = ref<Concept[]>([]);
const questions = ref<AdminQuestionSummary[]>([]);
const statusFilter = ref<ContentStatus | "">(queryStringValue(route.query,
  "status") as ContentStatus | "");
let routeStatus = statusFilter.value;
const page = ref(queryPage(route.query));
const totalPages = ref(0);
const totalElements = ref(0);
const loading = ref(true);
const loadError = ref<RequestErrorPresentation>();
const relationLoading = ref(true);
const relationError = ref<RequestErrorPresentation>();
let loadGeneration = 0;
let relationGeneration = 0;
let disposed = false;

async function loadQuestions() {
  if (disposed) return;
  const generation = ++loadGeneration;
  loading.value = true;
  loadError.value = undefined;
  try {
    const questionPage = await fetchAdminQuestions({
      ...(statusFilter.value ? {
        status: statusFilter.value
      } : {}),
      page: page.value,
      size: ADMIN_PAGE_SIZE,
      sort: "id,desc",
    });
    if (generation !== loadGeneration) return;
    const validPage = normalizedPage(page.value, questionPage.totalPages);
    if (validPage !== page.value) {
      await replaceAdminQuery(router, route.query, {
        page: validPage
      });
      return;
    }
    questions.value = questionPage.content;
    page.value = questionPage.page;
    totalPages.value = questionPage.totalPages;
    totalElements.value = questionPage.totalElements;
  } catch (caught) {
    if (generation === loadGeneration) loadError.value = presentRequestError(caught);
  } finally {
    if (generation === loadGeneration) loading.value = false;
  }
}

async function loadRelations() {
  if (disposed) return;
  const generation = ++relationGeneration;
  relationLoading.value = true;
  relationError.value = undefined;
  try {
    const [allTopics, allConcepts] = await Promise.all([
      fetchAllPages((candidatePage, size) => fetchTopics({
        active: true,
        page: candidatePage,
        size
      })),
      fetchAllPages((candidatePage, size) => fetchConcepts({
        active: true,
        page: candidatePage,
        size
      })),
    ]);
    if (generation !== relationGeneration) return;
    topics.value = allTopics;
    concepts.value = allConcepts;
  } catch (caught) {
    if (generation === relationGeneration) relationError.value = presentRequestError(caught);
  } finally {
    if (generation === relationGeneration) relationLoading.value = false;
  }
}

async function changeFilter() {
  clearSelection();
  await updateAdminQuery(router, route.query, {
    page: 0,
    status: statusFilter.value || undefined
  });
}

async function changePage(nextPage: number) {
  await updateAdminQuery(router, route.query, {
    page: nextPage,
    status: statusFilter.value || undefined
  });
}

watch(() => route.query, () => {
  const nextStatus = queryStringValue(route.query, "status") as ContentStatus | "";
  if (nextStatus !== routeStatus) clearSelection();
  routeStatus = nextStatus;
  statusFilter.value = nextStatus;
  page.value = queryPage(route.query);
  void loadQuestions();
}, {
  deep: true
});

const {
  selectedQuestion,
  detailError,
  detailLoading,
  retryQuestionDetail,
  feedback,
  form,
  criteria,
  newCriterionConceptId,
  topicConcepts,
  availableConcepts,
  clearSelection,
  selectQuestionForEditing,
  saveQuestionDraft,
  addCriterion,
  saveCriteria,
  reviewSelectedQuestion,
  publishSelectedQuestion,
  retireSelectedQuestion,
  newVersion
} = useAdminQuestionEditor(concepts, loadQuestions);

onMounted(() => {
  void loadQuestions();
  void loadRelations();
});
onBeforeUnmount(() => {
  disposed = true;
  loadGeneration++;
  relationGeneration++;
});
</script>

<template>
  <section>
    <header class="admin-page-heading">
      <div>
        <p class="eyebrow">QUESTION BANK</p>
        <h1>문제</h1>
      </div>
      <p>모범 답안과 Concept 가중치의 합이 1.00인지 검수한 뒤 공개합니다.</p>
    </header>
    <AdminFeedback :success="feedback.successMessage.value" :error="feedback.formError.value" :field-errors="feedback.fieldErrors.value" />
    <RequestFailure v-if="loadError" :failure="loadError" title="문제 목록을 불러오지 못했습니다." retry-key="list" @retry="loadQuestions" />
    <RequestFailure v-if="detailError" :failure="detailError" title="문제 상세를 불러오지 못했습니다." retry-key="detail" @retry="retryQuestionDetail" />
    <p v-if="detailLoading" role="status" aria-busy="true">문제 상세를 불러오는 중…</p>
    <RequestFailure v-if="relationError" :failure="relationError" title="관계 후보를 불러오지 못했습니다." retry-key="relations" @retry="loadRelations" />
    <p v-else-if="relationLoading" role="status" aria-busy="true" class="admin-loading">관계 후보를 불러오는 중…</p>
    <div class="admin-toolbar"><label>상태 <select v-model="statusFilter" @change="changeFilter">
          <option value="">전체</option>
          <option>DRAFT</option>
          <option>PUBLISHED</option>
          <option>RETIRED</option>
        </select></label><button class="secondary-button" @click="clearSelection">새 문제</button></div>
    <p v-if="loading" role="status" aria-busy="true" class="admin-loading">문제를 불러오는 중…</p>
    <div v-else-if="!loadError" class="admin-editor-layout">
      <p v-if="!questions.length" role="status">조건에 맞는 문제가 없습니다.</p>
      <ul v-else class="admin-list selectable">
        <li v-for="question in questions" :key="question.id"><button class="row-button" type="button"
            :data-question-id="question.id" :aria-pressed="selectedQuestion?.id === question.id"
            @click="selectQuestionForEditing(question)"><strong>{{ question.content }}</strong><small>v{{ question.questionVersion }}
              · {{ question.status }} · {{ question.difficulty }}</small></button></li>
      </ul>
      <section v-if="!detailLoading && !detailError" class="admin-panel">
        <h2>{{ selectedQuestion ? `Question #${selectedQuestion.id} · v${selectedQuestion.questionVersion}` : "새 문제" }}</h2>
        <form class="admin-form" @submit.prevent="saveQuestionDraft">
          <label>Topic<select v-model="form.topicId" required>
              <option value="" disabled>선택</option>
              <option v-for="topic in topics" :key="topic.id" :value="topic.id">{{ topic.name }}
              </option>
            </select></label>
          <label>난이도<select v-model="form.difficulty">
              <option>BASIC</option>
              <option>INTERMEDIATE</option>
              <option>ADVANCED</option>
            </select></label>
          <label>문제 본문<textarea v-model="form.content" rows="5" required /></label>
          <label>모범 답안<textarea v-model="form.referenceAnswer" rows="7" required /></label>
          <div class="admin-actions">
            <button v-if="!selectedQuestion || selectedQuestion.status === 'DRAFT'" class="primary-button"
              :disabled="feedback.submitting.value">{{ selectedQuestion ? "초안 수정" : "초안 등록" }}</button>
            <button class="secondary-button" v-if="selectedQuestion?.status === 'PUBLISHED'" type="button"
              :disabled="feedback.submitting.value" @click="newVersion">현재 입력으로 새 버전</button>
          </div>
        </form>
        <section v-if="selectedQuestion" class="criteria-panel">
          <div class="section-heading">
            <h3>평가 Concept</h3>
            <div v-if="selectedQuestion.status === 'DRAFT'" class="criteria-add"><select
                v-model.number="newCriterionConceptId" aria-label="추가할 Concept">
                <option :value="undefined">선택</option>
                <option v-for="concept in availableConcepts" :key="concept.id" :value="concept.id">
                  {{ concept.name }}</option>
              </select><button class="secondary-button" :disabled="newCriterionConceptId === undefined"
                @click="addCriterion">Concept 추가</button></div>
          </div>
          <div v-for="(row, index) in criteria" :key="`${row.conceptId}-${index}`"
            class="criteria-row">
            <select v-model.number="row.conceptId" aria-label="평가 Concept" :disabled="selectedQuestion.status !== 'DRAFT'">
              <option v-for="concept in topicConcepts" :key="concept.id" :value="concept.id">
                {{ concept.name }}</option>
            </select>
            <input v-model.number="row.weight" :disabled="selectedQuestion.status !== 'DRAFT'" type="number"
              min="0.01" max="1" step="0.01" aria-label="가중치" />
            <label><input v-model="row.required" :disabled="selectedQuestion.status !== 'DRAFT'"
                type="checkbox" /> 필수</label>
            <button class="secondary-button" v-if="selectedQuestion.status === 'DRAFT'" :disabled="feedback.submitting.value"
              @click="criteria.splice(index, 1)">삭제</button>
          </div>
          <div class="admin-actions"><button class="secondary-button" v-if="selectedQuestion.status === 'DRAFT'"
              :disabled="feedback.submitting.value" @click="saveCriteria">평가 기준 저장</button><button class="secondary-button"
              v-if="selectedQuestion.status === 'DRAFT'" :disabled="feedback.submitting.value"
              @click="reviewSelectedQuestion">검수</button><button v-if="selectedQuestion.status === 'DRAFT'"
              class="primary-button" :disabled="feedback.submitting.value"
              @click="publishSelectedQuestion">공개</button><button class="secondary-button"
              v-if="selectedQuestion.status === 'PUBLISHED'" :disabled="feedback.submitting.value"
              @click="retireSelectedQuestion">폐기</button></div>
        </section>
      </section>
    </div>
    <AdminPagination v-if="!loading && !loadError" :page="page" :total-pages="totalPages" :total-elements="totalElements"
      @change="changePage" />
  </section>
</template>
