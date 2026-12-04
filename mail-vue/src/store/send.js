import { defineStore } from 'pinia'

export const useSendStore = defineStore('send', {
    state: () => ({
        deleteId: 0,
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
