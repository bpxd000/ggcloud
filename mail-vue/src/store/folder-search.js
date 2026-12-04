// [S64] 回收站/垃圾邮件顶栏搜索：独立的搜索状态，避免与收件箱/已发送/全部邮件互相覆盖。
// 形状与 store/email.js 的 searchParams / setSearchParams 一致，供 components/email-search 直接复用。
import { defineStore } from 'pinia'

function createFolderSearchStore(id) {
  return defineStore(id, {
    state: () => ({
      searchParams: {
        text: '',
        type: 'subject',
        startDate: '',
        endDate: '',
        // [S67] 仅当前账号（默认 false = 搜索跨全部账号）
        currentAccountOnly: false,
      },
    }),
    actions: {
      setSearchParams(params) {
        this.searchParams = {
          ...this.searchParams,
          ...params,
        }
      },
    },
  })
}

// [S64] 回收站页搜索状态
export const useDeletedSearchStore = createFolderSearchStore('folderDeletedSearch')

// [S64] 垃圾邮件页搜索状态
export const useSpamSearchStore = createFolderSearchStore('folderSpamSearch')
