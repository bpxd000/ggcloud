import { defineStore } from 'pinia'

export const useUiStore = defineStore('ui', {
    state: () => ({
        asideShow: window.innerWidth > 1024,
        accountShow: false,
        backgroundLoading: true,
        changeNotice: 0,
        writerRef: null,
        changePreview: 0,
        previewData: {},
        key: 0,
        dark: false,
        // 自研：主题跟随系统。true 时 dark 由系统 prefers-color-scheme 决定，忽略用户手选
        followSystem: false,
        asideCount: {
            email: 0,
            send: 0,
            sysEmail: 0
        },
        // [S67] 跨账号搜索进行中：左侧账号面板不高亮（勾「仅当前账号」时为 false）
        searching: false
    }),
    actions: {
        showNotice() {
            this.changeNotice ++
        },
        previewNotice(data) {
            this.previewData = data
            this.changePreview ++
        }
    },
    persist: {
        pick: ['accountShow','dark','followSystem'],
    },
})
