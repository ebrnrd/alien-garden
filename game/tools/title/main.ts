import { mount } from 'svelte';
import '../../src/design/base.css';
import { fitText } from '../../src/design/text.ts';
import Tool from './Tool.svelte';

await fitText();
mount(Tool, { target: document.getElementById('page')! });
