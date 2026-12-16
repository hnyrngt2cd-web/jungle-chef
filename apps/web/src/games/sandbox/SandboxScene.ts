import Phaser from 'phaser';
import { assetUrl } from '@/shared/assets/manifest';
import { BRIDGE_KEY, type GameBridge } from '../host/types';

const FONT = 'Rubik, system-ui, sans-serif';
const GORILLA_KEY = 'gorilla';
const BTN_W = 240;
const BTN_H = 56;

/** Тестовая сцена: подтверждает, что Phaser, ввод касанием и адаптивный размер работают.
 *  Использует тот же ассет гориллы, что и комната (по id из манифеста).
 *  Это НЕ игровая механика: монет, очков и наград здесь нет. */
export default class SandboxScene extends Phaser.Scene {
  private bridge!: GameBridge;
  private taps = 0;
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private gorilla!: Phaser.GameObjects.Image;
  private btn!: Phaser.GameObjects.Graphics;
  private btnLabel!: Phaser.GameObjects.Text;
  private btnZone!: Phaser.GameObjects.Zone;

  constructor() {
    super('SandboxScene');
  }

  preload(): void {
    this.load.svg(GORILLA_KEY, assetUrl('room.gorilla'), { width: 400, height: 480 });
  }

  create(): void {
    this.bridge = this.registry.get(BRIDGE_KEY) as GameBridge;
    this.taps = 0;

    this.title = this.add.text(0, 0, this.bridge.title, { fontFamily: FONT, fontStyle: '700', color: '#eef6f1' }).setOrigin(0.5);
    this.hint = this.add.text(0, 0, 'Тапни по горилле', { fontFamily: FONT, color: '#a9c2b6' }).setOrigin(0.5);

    this.gorilla = this.add.image(0, 0, GORILLA_KEY).setOrigin(0.5, 1).setInteractive({ useHandCursor: true });
    this.gorilla.on('pointerdown', () => this.onTap());

    this.btn = this.add.graphics();
    this.btnLabel = this.add.text(0, 0, 'Завершить', { fontFamily: FONT, fontStyle: '700', fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);
    this.btnZone = this.add.zone(0, 0, BTN_W, BTN_H).setInteractive({ useHandCursor: true });
    this.btnZone.on('pointerdown', () =>
      this.bridge.bus.emit('finish', { engine: this.bridge.engine, clientSummary: { taps: this.taps } }),
    );

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
    this.bridge.bus.emit('ready', { engine: this.bridge.engine });
  }

  private onTap(): void {
    this.taps += 1;
    this.hint.setText(`Касаний: ${this.taps}`);
    const base = this.gorilla.scale;
    this.tweens.add({ targets: this.gorilla, scale: { from: base * 1.12, to: base }, duration: 240, ease: 'Back.Out' });
  }

  private layout(): void {
    const { width: w, height: h } = this.scale;
    const unit = Math.min(w, h);
    this.title.setFontSize(Math.max(22, unit * 0.07)).setPosition(w / 2, h * 0.14);
    this.hint.setFontSize(Math.max(16, unit * 0.045)).setPosition(w / 2, h * 0.22);

    const gh = Math.min(h * 0.46, w * 0.8 * 1.2);
    this.gorilla.setScale(gh / this.gorilla.height).setPosition(w / 2, h * 0.72);

    const by = h * 0.82 + BTN_H / 2;
    this.btn.clear().fillStyle(0xa52330, 1).fillRoundedRect(w / 2 - BTN_W / 2, by - BTN_H / 2 + 4, BTN_W, BTN_H, 28)
      .fillStyle(0xd1323f, 1).fillRoundedRect(w / 2 - BTN_W / 2, by - BTN_H / 2, BTN_W, BTN_H, 28);
    this.btnLabel.setPosition(w / 2, by);
    this.btnZone.setPosition(w / 2, by);
  }
}
