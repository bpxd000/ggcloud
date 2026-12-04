<template>
  <!-- [S66] 联系人页：搜索 + 添加 + 导入 + 列表（宽屏表格 / 窄屏卡片） -->
  <div class="contact-page">
    <div class="contact-toolbar">
      <!-- [S66] 操作按钮放在搜索框前面；选中行后出现批量删除 -->
      <div class="contact-actions">
        <el-button v-if="selectedIds.length" type="danger" @click="batchRemove">
          {{ t('contactBatchDelete') }} ({{ selectedIds.length }})
        </el-button>
        <el-button @click="importRecent">{{ t('contactImportRecent') }}</el-button>
        <el-button type="primary" @click="openAdd">{{ t('contactAdd') }}</el-button>
      </div>
      <el-input v-model="keyword" clearable class="contact-search" :placeholder="t('contactSearchPlaceholder')">
        <template #prefix>
          <Icon icon="bytesize:search" width="20" height="20"/>
        </template>
      </el-input>
    </div>

    <div class="contact-body">
      <!-- [S67] 首次无缓存时显示骨架，不再先闪「暂无联系人」 -->
      <div class="contact-skeleton" v-if="loading && !rows.length">
        <div class="sk-row" v-for="n in 6" :key="n">
          <div class="sk-bar sk-check"></div>
          <div class="sk-bar sk-name"></div>
          <div class="sk-bar sk-mail"></div>
          <div class="sk-bar sk-time"></div>
        </div>
      </div>
      <template v-else-if="filtered.length">
        <!-- 宽屏：三列表格，行悬停出操作 -->
        <div class="contact-table-wrap">
          <el-table :data="filtered" row-key="contactId" class="contact-table" @selection-change="onSelectionChange">
            <el-table-column type="selection" width="42"/>
            <el-table-column :label="t('contactName')" min-width="140">
              <template #default="{row}">
                <span class="c-name">{{ row.name || '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="t('contactEmail')" min-width="220">
              <template #default="{row}">
                <span class="c-email">{{ row.email }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="t('contactCreateTime')" width="180">
              <template #default="{row}">
                <span class="c-time">{{ formatTime(row.createTime) }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="t('contactActions')" width="300" align="right">
              <template #default="{row}">
                <span class="row-actions">
                  <el-button link type="primary" @click="viewThread(row)">
                    <Icon icon="mdi:history" width="16" height="16"/>
                    <span class="act-label">{{ t('contactViewThread') }}</span>
                  </el-button>
                  <el-button link type="primary" @click="openEdit(row)">
                    <Icon icon="hugeicons:quill-write-01" width="16" height="16"/>
                    <span class="act-label">{{ t('contactEditShort') }}</span>
                  </el-button>
                  <el-button link type="danger" @click="remove(row)">
                    <Icon icon="fluent:delete-20-regular" width="16" height="16"/>
                    <span class="act-label">{{ t('contactDeleteShort') }}</span>
                  </el-button>
                </span>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <!-- 窄屏：两行卡片，操作收进 … -->
        <div class="contact-cards">
          <div class="contact-card" v-for="row in filtered" :key="row.contactId">
            <el-checkbox class="card-check" :model-value="selectedIds.includes(row.contactId)"
                         @change="checked => toggleSelect(row, checked)"/>
            <div class="card-main">
              <div class="card-name" v-if="row.name">{{ row.name }}</div>
              <div class="card-email">{{ row.email }}</div>
            </div>
            <el-dropdown trigger="click" @command="cmd => onCommand(cmd, row)">
              <span class="card-more">···</span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="thread">
                    <Icon icon="mdi:history" width="16" height="16"/>
                    <span>{{ t('contactViewThread') }}</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="edit">
                    <Icon icon="hugeicons:quill-write-01" width="16" height="16"/>
                    <span>{{ t('contactEditShort') }}</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="delete" divided>
                    <Icon icon="fluent:delete-20-regular" width="16" height="16"/>
                    <span>{{ t('contactDeleteShort') }}</span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>
      </template>
      <div class="contact-empty" v-else>
        <el-empty :description="keyword ? t('noResult') : t('contactEmpty')">
          <span class="empty-hint">{{ keyword ? '' : t('contactEmptyHint') }}</span>
        </el-empty>
      </div>
    </div>

    <!-- 添加 / 编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="editing ? t('contactEdit') : t('contactMarkTitle')"
               width="420px" class="contact-dialog" :close-on-click-modal="false">
      <el-form :model="form" label-width="70px">
        <el-form-item :label="t('contactName')">
          <el-input v-model="form.name" maxlength="50" :placeholder="t('contactName')"/>
        </el-form-item>
        <el-form-item :label="t('contactEmail')">
          <el-input v-model="form.email" :placeholder="t('contactEmail')"/>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ t('cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ t('save') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
// [S66] 联系人列表：数据落 D1，按登录用户隔离；搜索纯前端即时过滤
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Icon } from '@iconify/vue'
import router from '@/router/index.js'
import { useEmailStore } from '@/store/email.js'
import { useWriterStore } from '@/store/writer.js'
import { useContactStore } from '@/store/contact.js'
// [S68] 时间显示统一走 utils/day.js 的 localDayjs（UTC 裸串 → 浏览器时区）
import { localDayjs } from '@/utils/day.js'
import {
  contactAdd, contactBatchAdd, contactDelete, contactList, contactUpdate
} from '@/request/contact.js'

defineOptions({ name: 'contact' })
const { t } = useI18n()
const contactStore = useContactStore()
const emailStore = useEmailStore()
const writerStore = useWriterStore()

const keyword = ref('')
const rows = ref([])
const selectedIds = ref([])
// [S67] 无缓存时显示骨架
const loading = ref(true)
const dialogVisible = ref(false)
const editing = ref(null)
const saving = ref(false)
const form = reactive({ name: '', email: '' })

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return rows.value
  return rows.value.filter(item =>
    (item.name || '').toLowerCase().includes(kw) || (item.email || '').toLowerCase().includes(kw))
})

function formatTime(value) {
  if (!value) return ''
  // [S68] 库里是 UTC 裸串，必须按 UTC 解析再转浏览器时区；原先 new Date(裸串) 会被当本地时间，少 8 小时
  const d = localDayjs(value)
  if (!d.isValid()) return String(value).slice(0, 16)
  return d.format('YYYY-MM-DD HH:mm')
}

async function load() {
  const token = localStorage.getItem('token') || ''
  const hasCache = contactStore.loaded && contactStore.ownerToken === token
  // [S67] 有缓存先立刻渲染，再后台静默拉最新；无缓存才显示骨架
  if (hasCache) {
    rows.value = contactStore.list.slice()
    loading.value = false
  } else {
    rows.value = []
    loading.value = true
  }
  try {
    const data = await contactStore.fetchList(true)
    rows.value = data.slice()
  } finally {
    loading.value = false
    selectedIds.value = []
  }
}

// [S66] 批量选择：宽屏 el-table 与窄屏卡片共用同一份 selectedIds
function onSelectionChange(list) {
  selectedIds.value = list.map(item => item.contactId)
}

function toggleSelect(row, checked) {
  selectedIds.value = checked
    ? [...selectedIds.value, row.contactId]
    : selectedIds.value.filter(id => id !== row.contactId)
}

async function batchRemove() {
  const ids = [...selectedIds.value]
  if (!ids.length) return
  try {
    await ElMessageBox.confirm(t('contactBatchDeleteConfirm', { n: ids.length }), t('contact'), {
      type: 'warning', confirmButtonText: t('contactDeleteShort'), cancelButtonText: t('cancel')
    })
  } catch (e) {
    return
  }
  await Promise.all(ids.map(id => contactDelete(id)))
  await load()
}

function openAdd() {
  editing.value = null
  form.name = ''
  form.email = ''
  dialogVisible.value = true
}

function openEdit(row) {
  editing.value = row
  form.name = row.name || ''
  form.email = row.email
  dialogVisible.value = true
}

async function save() {
  const email = String(form.email || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    ElMessage({ message: t('contactInvalidEmail'), type: 'warning', plain: true })
    return
  }
  saving.value = true
  try {
    if (editing.value) {
      await contactUpdate({ contactId: editing.value.contactId, name: form.name.trim(), email })
    } else {
      await contactAdd({ name: form.name.trim(), email })
    }
    dialogVisible.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(t('contactDeleteConfirm', { name: row.name || row.email }), t('contact'), {
      type: 'warning', confirmButtonText: t('clear'), cancelButtonText: t('cancel')
    })
  } catch (e) {
    return
  }
  await contactDelete(row.contactId)
  await load()
}

function viewThread(row) {
  // [S66] 双向匹配：发件人或收件人是该地址都算往来（senderAddress 只搜发件人会漏）
  // [S67] 往来固定搜全部账号、且不限收发（收件 + 已发送一起列）
  emailStore.threadMode = true
  emailStore.setSearchParams({ text: row.email, type: 'contactAddress', startDate: '', endDate: '', currentAccountOnly: false })
  router.push({ name: 'email' })
}

function onCommand(cmd, row) {
  if (cmd === 'thread') viewThread(row)
  else if (cmd === 'edit') openEdit(row)
  else if (cmd === 'delete') remove(row)
}

async function importRecent() {
  const list = writerStore.sendRecipientRecord || []
  if (!list.length) {
    // [S73] 这里判断的只是「最近联系人记录为空」，与页面是否有联系人无关，
    // 原来复用 contactEmpty（暂无联系人）会被误解为页面没数据，改用独立文案
    ElMessage({ message: t('contactImportNone'), type: 'info', plain: true })
    return
  }
  const data = await contactBatchAdd(list)
  await load()
  ElMessage({
    message: t('contactImported', { added: data?.added || 0, skipped: data?.skipped || 0 }),
    type: 'success', plain: true
  })
}

onMounted(load)
</script>

<style scoped>
.contact-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  min-width: 0;
  background: var(--el-bg-color);
}

.contact-toolbar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.contact-search {
  width: 320px;
  max-width: 60%;
}

.contact-actions {
  display: flex;
  gap: 8px;
  flex: none;
}

.contact-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px 18px 18px;
}

/* [S67] 首次加载骨架：中性灰条，不闪烁、不做动画 */
.contact-skeleton {
  padding-top: 4px;
}

.sk-row {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 52px;
  border-bottom: 0.5px solid var(--el-border-color-lighter);
}

.sk-bar {
  height: 12px;
  border-radius: 4px;
  background: var(--el-fill-color);
}

.sk-check {
  width: 14px;
  flex: none;
}

.sk-name {
  width: 120px;
  flex: none;
}

.sk-mail {
  flex: 1;
  max-width: 280px;
}

.sk-time {
  width: 110px;
  flex: none;
}

.c-email {
  color: var(--el-text-color-regular);
}

.c-time {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

/* [S66] 宽屏操作按钮常显（不用悬停、不用省略点）；窄屏走卡片里的 … 菜单 */
.row-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  opacity: 1;
}

.row-actions .el-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0;
  font-size: 12px;
}

.contact-cards,
.card-more,
.card-check {
  display: none;
}

.contact-empty {
  display: flex;
  justify-content: center;
  padding-top: 12vh;
}

.empty-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

:deep(.el-dialog) {
  border-radius: 10px;
}

@media (max-width: 767px) {
  .contact-toolbar {
    padding: 10px 12px;
  }
  .contact-search {
    width: auto;
    flex: 1;
    max-width: none;
  }
  .contact-actions :deep(.el-button) {
    padding: 7px 8px;
    font-size: 12px;
  }
  .contact-body {
    padding: 0 12px 12px;
  }
  .contact-table-wrap {
    display: none;
  }
  .contact-cards {
    display: block;
  }
  .contact-card {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 4px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }
  .card-main {
    flex: 1;
    min-width: 0;
  }
  .card-name {
    font-size: 14px;
    color: var(--el-text-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .card-email {
    margin-top: 4px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .card-check {
    display: block;
    flex: none;
  }
  .card-more {
    display: block;
    flex: none;
    width: 28px;
    height: 28px;
    line-height: 24px;
    text-align: center;
    border-radius: 4px;
    color: var(--el-text-color-secondary);
    cursor: pointer;
  }
  :deep(.el-dialog) {
    width: 90vw !important;
    margin-top: 15vh !important;
    max-height: calc(85vh - 24px);
  }
}
</style>
