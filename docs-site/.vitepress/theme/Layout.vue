<script setup>
import DefaultTheme from 'vitepress/theme'
import { useData, withBase } from 'vitepress'
import { IconChevronRight, IconBook2 } from '@tabler/icons-vue'

const { Layout } = DefaultTheme
const { page } = useData()
</script>

<template>
  <Layout>
    <template #nav-bar-content-before>
      <div class="breadcrumb">
        <IconBook2 :size="18" stroke="1.7" aria-hidden="true" />
        <a :href="withBase('/')">Docs</a>
        <IconChevronRight :size="14" aria-hidden="true" />
        <span>{{ page.title }}</span>
      </div>
    </template>
  </Layout>
</template>
