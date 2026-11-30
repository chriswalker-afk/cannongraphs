import {defineConfig} from '@playwright/test';
import config from './playwright.config';
export default defineConfig({...config,testDir:'./tutorial-evidence',timeout:150000,workers:2,reporter:'list',outputDir:'tutorial-evidence-traces',use:{...config.use,deviceScaleFactor:1}});
