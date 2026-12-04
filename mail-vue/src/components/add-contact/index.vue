<template>
  <!-- [S66] 邮件详情页地址行尾：加入联系人（宽屏悬停气泡，窄屏常显无气泡） -->
  <span v-if="normalized.length" class="add-contact-wrap">
    <!-- [S66] 宽屏图标后直接带文字，不再弹气泡；窄屏只留图标 -->
    <span class="ac-trigger" :class="{ 'is-added': allAdded }" @click="onClick">
      <Icon icon="mynaui:users-add" width="16" height="16"/>
      <span class="ac-label">{{ labelText }}</span>
    </span>

    <el-dialog v-model="dialogVisible" :title="t('contactMarkTitle')" width="420px"
               class="ac-dialog" :close-on-click-modal="false">
      <template v-if="!multi">
        <el-form :model="form" label-width="70px">
          <el-form-item :label="t('contactName')">
            <el-input v-model="form.name" maxlength="50" :placeholder="t('contactName')"/>
          </el-form-item>
          <el-form-item :label="t('contactEmail')">
            <el-input v-model="form.email" readonly/>
          </el-form-item>
        </el-form>
      </template>
      <template v-else>
        <div class="ac-select-title">{{ t('contactSelectTitle') }}</div>
        <el-checkbox-group v-model="selected" class="ac-select-list">
          <el-checkbox v-for="item in normalized" :key="item.email" :label="item.email"
                       :disabled="contactStore.isAdded(item.email)">
            <span class="ac-opt-name">{{ item.name || item.email }}</span>
            <span class="ac-opt-email">{{ item.email }}</span>
          </el-checkbox>
        </el-checkbox-group>
      </template>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ t('cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="save">
          {{ multi ? t('contactAddSelected') : t('save') }}
        </el-button>
      </template>
    </el-dialog>
  </span>
</template>

<script setup>
// [S66] 加入联系人：一个地址直接弹预填框；多个地址先勾选。邮箱只读，防止存错地址。
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { Icon } from '@iconify/vue'
import { useContactStore } from '@/store/contact.js'
import { useUserStore } from '@/store/user.js'
import { contactAdd, contactBatchAdd } from '@/request/contact.js'

const props = defineProps({
  emails: { type: Array, default: () => [] }
})

defineOptions({ name: 'addContact' })
const { t } = useI18n()
const contactStore = useContactStore()
const userStore = useUserStore()

const dialogVisible = ref(false)
const saving = ref(false)
const selected = ref([])
const form = reactive({ name: '', email: '' })

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const normalized = computed(() => {
  const own = [userStore.user?.email, userStore.user?.username]
    .filter(v => EMAIL_RE.test(String(v || '').trim()))
    .map(v => String(v).trim().toLowerCase())
  const seen = new Set()
  return (props.emails || [])
    .map(item => typeof item === 'string' ? { email: item, name: '' } : item)
    .map(item => ({
      email: String(item?.email || '').trim().toLowerCase(),
      name: String(item?.name || '').trim().slice(0, 50)
    }))
    .filter(item => EMAIL_RE.test(item.email) && !own.includes(item.email))
    .filter(item => !seen.has(item.email) && seen.add(item.email))
})

const multi = computed(() => normalized.value.length > 1)
const allAdded = computed(() => normalized.value.length > 0 && normalized.value.every(item => contactStore.isAdded(item.email)))
const labelText = computed(() => allAdded.value ? t('contactAlready') : t('contactAddTip'))

async function onClick() {
  if (allAdded.value) return
  await contactStore.fetchList()
  if (multi.value) {
    selected.value = normalized.value.filter(item => !contactStore.isAdded(item.email)).map(item => item.email)
  } else {
    form.email = normalized.value[0].email
    form.name = normalized.value[0].name
  }
  dialogVisible.value = true
}

async function save() {
  saving.value = true
  try {
    let message = ''
    if (multi.value) {
      if (!selected.value.length) {
        dialogVisible.value = false
        return
      }
      const data = await contactBatchAdd(selected.value)
      message = t('contactImported', { added: data?.added || 0, skipped: data?.skipped || 0 })
    } else {
      await contactAdd({ name: form.name.trim(), email: form.email })
      message = t('contactSaved')
    }
    dialogVisible.value = false
    await contactStore.fetchList(true)
    ElMessage({ message, type: 'success', plain: true })
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  contactStore.fetchList()
})
</script>

<style scoped>
.add-contact-wrap {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}

.ac-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  margin-left: 2px;
  padding: 0 4px;
  border-radius: 4px;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  vertical-align: middle;
}

.ac-label {
  font-size: 12px;
  white-space: nowrap;
}

.ac-trigger:hover {
  color: var(--el-color-primary);
}

.ac-trigger.is-added {
  color: var(--el-text-color-placeholder);
  cursor: default;
}

.ac-trigger.is-added:hover {
  color: var(--el-text-color-placeholder);
}

@media (max-width: 767px) {
  .ac-trigger {
    justify-content: center;
    width: 28px;
    padding: 0;
  }
  .ac-label {
    display: none;
  }
}

.ac-select-title {
  margin-bottom: 10px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.ac-select-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  overflow: auto;
}

.ac-opt-name {
  font-size: 13px;
}

.ac-opt-email {
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
