/**
 * 模块用途：
 *   只播放一份 click.wav。用 AudioBufferSourceNode 重叠播放，连点时各自从 0 开始。
 *   文件还没解码完或加载失败时保持静默，不合成其他声音。
 *
 * 使用方法：
 *   const engine = createSystemSoundEngine({ url: withBase('/sounds/click.wav') });
 *   engine.preload();
 *   engine.prime();
 *   engine.play();
 */

export interface SystemSoundEngineDeps {
	url: string;
	fetchImpl?: typeof fetch;
	audioContextFactory?: () => AudioContext;
}

export interface SystemSoundEngine {
	/** 后台拉取并解码 click.wav。失败只标记静默，不抛错。 */
	preload(): void;
	/** 在用户手势里恢复被浏览器挂起的 AudioContext。 */
	prime(): void;
	/** 立刻重叠播放 click.wav。 */
	play(): void;
}

const WAV_TARGET_PEAK = 0.55;
const WAV_GAIN_CAP = 6;

type AssetState =
	| { status: 'loading' }
	| { status: 'ready'; buffer: AudioBuffer; gain: number }
	| { status: 'html'; url: string }
	| { status: 'failed' };

/**
 * 创建只包含 click.wav 的播放引擎。url 由外部用 BASE_URL 拼好后注入。
 */
export function createSystemSoundEngine(deps: SystemSoundEngineDeps): SystemSoundEngine {
	const fetchImpl = deps.fetchImpl ?? fetch.bind(globalThis);
	const audioContextFactory =
		deps.audioContextFactory ??
		(() => {
			const Ctor =
				window.AudioContext ||
				(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
			if (!Ctor) throw new Error('AudioContext unavailable');
			return new Ctor();
		});

	let state: AssetState = { status: 'loading' };
	let context: AudioContext | null | undefined;
	let master: GainNode | null = null;
	let htmlTemplate: HTMLAudioElement | null = null;
	let preloadStarted = false;

	const getContext = (): AudioContext | null => {
		if (context !== undefined) return context;
		try {
			context = audioContextFactory();
			master = context.createGain();
			master.gain.value = 0.9;
			master.connect(context.destination);
		} catch {
			context = null;
			master = null;
		}
		return context;
	};

	const playBuffer = (buffer: AudioBuffer, voiceGain: number) => {
		const ctx = getContext();
		if (!ctx || !master) return;
		const trigger = () => {
			const source = ctx.createBufferSource();
			const gain = ctx.createGain();
			source.buffer = buffer;
			gain.gain.value = voiceGain;
			source.connect(gain);
			gain.connect(master!);
			source.start(0);
			source.onended = () => {
				source.disconnect();
				gain.disconnect();
			};
		};
		if (ctx.state === 'suspended') {
			void ctx
				.resume()
				.then(trigger)
				.catch(() => {
					// 自动播放受限或恢复失败时保持静默
				});
			return;
		}
		trigger();
	};

	/** 无法解码进 AudioBuffer 时，克隆 click.wav 并把 currentTime 归零。 */
	const playClone = (url: string) => {
		if (!htmlTemplate) {
			htmlTemplate = new Audio(url);
			htmlTemplate.preload = 'auto';
		}
		const node = htmlTemplate.cloneNode(true) as HTMLAudioElement;
		node.volume = 0.9;
		try {
			node.currentTime = 0;
		} catch {
			// 尚未可寻址时，新节点本身就从 0 开始
		}
		void node.play().catch(() => {
			// 自动播放拦截时不抛到点击链路
		});
	};

	const load = async () => {
		try {
			const response = await fetchImpl(deps.url);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const bytes = await response.arrayBuffer();
			if (bytes.byteLength < 44) throw new Error('audio too small');
			const ctx = getContext();
			if (!ctx) {
				state = { status: 'html', url: deps.url };
				return;
			}
			const buffer = await ctx.decodeAudioData(bytes.slice(0));
			state = { status: 'ready', buffer, gain: gainForBuffer(buffer) };
		} catch {
			state = { status: 'html', url: deps.url };
		}
	};

	return {
		preload() {
			if (preloadStarted) return;
			preloadStarted = true;
			void load();
		},
		prime() {
			const ctx = getContext();
			if (ctx && ctx.state === 'suspended') {
				void ctx.resume().catch(() => {
					// 恢复失败时这次打开保持静默
				});
			}
		},
		play() {
			try {
				if (state.status === 'ready') {
					playBuffer(state.buffer, state.gain);
					return;
				}
				if (state.status === 'html') {
					playClone(state.url);
				}
			} catch {
				// 音效失败不能影响窗口交互
			}
		},
	};
}

/**
 * 把过轻的 click.wav 抬到可听峰值，同时限制增益，避免爆音。
 */
function gainForBuffer(buffer: AudioBuffer): number {
	let peak = 0;
	for (let channelIndex = 0; channelIndex < buffer.numberOfChannels; channelIndex += 1) {
		const channel = buffer.getChannelData(channelIndex);
		for (let i = 0; i < channel.length; i += 1) {
			const value = Math.abs(channel[i]);
			if (value > peak) peak = value;
		}
	}
	if (peak <= 0.0001) return 1;
	return Math.min(WAV_GAIN_CAP, WAV_TARGET_PEAK / peak);
}
