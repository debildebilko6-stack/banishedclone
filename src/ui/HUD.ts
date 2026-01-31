import { TimeSystem } from '../systems/TimeSystem';
import { Player } from '../entities/Player';
import { ResourceType } from '../entities/Resource';
import { Stockpile } from '../entities/Building';
import { JobSystem } from '../systems/JobSystem';
import { JobType } from '../entities/Villager';

export class HUD {
    private container: HTMLElement;
    private timeLabel: HTMLElement;
    private seasonLabel: HTMLElement;
    private statsLabel: HTMLElement;
    private resourceLabel: HTMLElement;
    private jobPanel: HTMLElement;
    private buildMenu: HTMLElement;
    private isBuildMenuOpen: boolean = false;

    constructor(timeSystem: TimeSystem, player: Player, jobSystem: JobSystem, buildingSystem: any) {
        this.container = document.createElement('div');
        this.container.id = 'ui-hud';
        this.container.style.position = 'absolute';
        this.container.style.top = '10px';
        this.container.style.left = '10px';
        this.container.style.color = 'white';
        this.container.style.fontFamily = 'Inter, system-ui, sans-serif';
        this.container.style.background = 'rgba(0,0,0,0.7)';
        this.container.style.padding = '15px';
        this.container.style.borderRadius = '12px';
        this.container.style.backdropFilter = 'blur(10px)';
        this.container.style.border = '1px solid rgba(255,255,255,0.1)';
        this.container.style.minWidth = '220px';

        this.seasonLabel = this.createEl('div', { fontWeight: 'bold', fontSize: '1.2em', color: '#ffcc00' });
        this.timeLabel = this.createEl('div', { marginBottom: '10px', fontSize: '0.9em', opacity: '0.8' });

        this.statsLabel = this.createEl('div', {
            background: 'rgba(255,255,255,0.1)',
            padding: '8px',
            borderRadius: '8px',
            marginBottom: '15px',
            fontSize: '0.9em'
        });

        this.resourceLabel = this.createEl('div', { marginBottom: '15px' });

        this.jobPanel = this.createEl('div', {
            borderTop: '1px solid rgba(255,255,255,0.2)',
            paddingTop: '10px'
        });

        this.buildMenu = this.createEl('div', {
            display: 'none',
            position: 'absolute',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.8)',
            padding: '15px',
            borderRadius: '15px',
            border: '1px solid rgba(255,255,255,0.2)',
            backdropFilter: 'blur(10px)',
            gap: '15px',
            zIndex: '1000'
        });

        this.container.appendChild(this.seasonLabel);
        this.container.appendChild(this.timeLabel);
        this.container.appendChild(this.statsLabel);
        this.container.appendChild(this.resourceLabel);
        this.container.appendChild(this.jobPanel);
        document.body.appendChild(this.buildMenu);

        document.body.appendChild(this.container);

        this.initJobButtons(jobSystem);
        this.initBuildMenu(buildingSystem);

        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyB') this.toggleBuildMenu();
        });

        this.update(timeSystem, player, jobSystem, []);
    }

    private createEl(tag: string, style: Partial<CSSStyleDeclaration>): HTMLElement {
        const el = document.createElement(tag);
        Object.assign(el.style, style);
        return el;
    }

    private initJobButtons(jobSystem: JobSystem): void {
        const jobs = [JobType.FORESTER, JobType.MINER, JobType.FORAGER, JobType.FARMER, JobType.BUILDER, JobType.HUNTER, JobType.WOODCUTTER];

        this.jobPanel.innerHTML = '<div style="font-weight:bold; margin-bottom:5px;">Village Management</div>';

        jobs.forEach(job => {
            const row = this.createEl('div', {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '4px',
                fontSize: '0.85em'
            });

            const name = document.createElement('span');
            name.innerText = job;
            row.appendChild(name);

            const ctrls = document.createElement('div');
            ctrls.style.display = 'flex';
            ctrls.style.alignItems = 'center';
            ctrls.style.gap = '8px';

            const count = document.createElement('span');
            count.id = `count-${job}`;
            count.innerText = '0';
            count.style.minWidth = '20px';
            count.style.textAlign = 'center';

            const btnSub = this.createBtn('-', () => jobSystem.changeJob(job, -1));
            const btnAdd = this.createBtn('+', () => jobSystem.changeJob(job, 1));

            ctrls.appendChild(btnSub);
            ctrls.appendChild(count);
            ctrls.appendChild(btnAdd);
            row.appendChild(ctrls);
            this.jobPanel.appendChild(row);
        });

        const idleRow = this.createEl('div', { marginTop: '8px', fontSize: '0.8em', opacity: '0.7' });
        idleRow.id = 'idle-count';
        this.jobPanel.appendChild(idleRow);
    }

    private initBuildMenu(buildingSystem: any): void {
        const buildings = [
            { type: 'Stockpile', icon: '🛖', cost: { [ResourceType.WOOD]: 10 } },
            { type: 'Wooden House', icon: '🏠', cost: { [ResourceType.WOOD]: 15, [ResourceType.STONE]: 5 } },
            { type: 'Storage Barn', icon: '📦', cost: { [ResourceType.WOOD]: 30, [ResourceType.STONE]: 10 } },
            { type: 'Woodcutter Hut', icon: '🪓', cost: { [ResourceType.WOOD]: 10, [ResourceType.STONE]: 5 } }
        ];

        this.buildMenu.innerHTML = '<div style="font-weight:bold; color:white; margin-bottom:10px; text-align:center;">Build Menu (B)</div><div style="display:flex; gap:10px;"></div>';
        const tray = this.buildMenu.querySelector('div:last-child') as HTMLElement;

        buildings.forEach(b => {
            const btn = this.createEl('div', {
                width: '80px',
                height: '80px',
                background: 'rgba(255,255,255,0.1)',
                borderRadius: '10px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                border: '1px solid rgba(255,255,255,0.1)',
                transition: 'all 0.2s',
                padding: '5px'
            });

            let costText = '';
            for (const [res, amt] of Object.entries(b.cost)) {
                const icon = res === ResourceType.WOOD ? '🪵' : res === ResourceType.STONE ? '🪨' : '';
                costText += `<span style="font-size: 0.7em; opacity: 0.9;">${amt}${icon}</span> `;
            }

            btn.innerHTML = `
                <span style="font-size: 1.5em;">${b.icon}</span>
                <span style="font-size: 0.7em; margin-top:2px; font-weight:bold;">${b.type}</span>
                <div style="display:flex; gap:4px; margin-top:4px;">${costText}</div>
            `;

            btn.onmouseover = () => {
                btn.style.background = 'rgba(255,255,255,0.2)';
                btn.style.transform = 'scale(1.05)';
            };
            btn.onmouseleave = () => {
                btn.style.background = 'rgba(255,255,255,0.1)';
                btn.style.transform = 'scale(1)';
            };
            btn.onclick = () => {
                buildingSystem.startPlacement(b.type);
                this.toggleBuildMenu();
            };
            tray.appendChild(btn);
        });
    }

    public toggleBuildMenu(): void {
        this.isBuildMenuOpen = !this.isBuildMenuOpen;
        this.buildMenu.style.display = this.isBuildMenuOpen ? 'block' : 'none';
    }
    private createBtn(text: string, onClick: () => void): HTMLButtonElement {
        const btn = document.createElement('button');
        btn.innerText = text;
        btn.style.background = 'rgba(255,255,255,0.2)';
        btn.style.border = 'none';
        btn.style.color = 'white';
        btn.style.width = '24px';
        btn.style.height = '24px';
        btn.style.borderRadius = '4px';
        btn.style.cursor = 'pointer';
        btn.style.fontSize = '1.1em';
        btn.onmouseover = () => btn.style.background = 'rgba(255,255,255,0.4)';
        btn.onmouseleave = () => btn.style.background = 'rgba(255,255,255,0.2)';
        btn.onclick = onClick;
        return btn;
    }

    public update(timeSystem: TimeSystem, player: Player, jobSystem: JobSystem, stockpiles: Stockpile[]): void {
        const hours = Math.floor(timeSystem.dayTime);
        const minutes = Math.floor((timeSystem.dayTime - hours) * 60);
        const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;

        this.timeLabel.innerText = `Day ${timeSystem.day} • ${timeString}`;
        this.seasonLabel.innerText = timeSystem.season.toUpperCase();

        this.statsLabel.innerHTML = `
            <div style="display:flex; justify-content:space-between;"><span>Health:</span> <span>${Math.floor(player.health)}%</span></div>
            <div style="display:flex; justify-content:space-between;"><span>Hunger:</span> <span>${Math.floor(player.hunger)}%</span></div>
            <div style="display:flex; justify-content:space-between;"><span>Temp:</span> <span>${Math.floor(player.temperature)}°</span></div>
        `;

        // Total Resources
        const total: Record<string, number> = {};
        const types = [
            ResourceType.WOOD, ResourceType.STONE, ResourceType.BERRY, ResourceType.CROP,
            ResourceType.IRON, ResourceType.COAL, ResourceType.VENISON, ResourceType.LEATHER
        ];

        types.forEach(t => {
            total[t] = (player.inventory[t] || 0);
            stockpiles.forEach(s => total[t] += (s.storage[t] || 0));
        });

        this.resourceLabel.innerHTML = `
            <div style="font-weight:bold; margin-bottom:5px;">Global Stockpile</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 5px; font-size: 0.85em;">
                <span>🪵 Wood:</span> <span>${total[ResourceType.WOOD]}</span>
                <span>🪨 Stone:</span> <span>${total[ResourceType.STONE]}</span>
                <span>🫐 Berry:</span> <span>${total[ResourceType.BERRY]}</span>
                <span>🌾 Crops:</span> <span>${total[ResourceType.CROP]}</span>
                <span>⛓️ Iron:</span> <span>${total[ResourceType.IRON]}</span>
                <span>🌑 Coal:</span> <span>${total[ResourceType.COAL]}</span>
                <span>🥩 Meat:</span> <span>${total[ResourceType.VENISON]}</span>
                <span>🧤 Leather:</span> <span>${total[ResourceType.LEATHER]}</span>
                <span>🔥 Firewood:</span> <span>${total[ResourceType.FIREWOOD]}</span>
            </div>
        `;

        // Job Counts
        const counts = jobSystem.getJobCounts();
        for (const [job, count] of Object.entries(counts)) {
            const el = document.getElementById(`count-${job}`);
            if (el) el.innerText = count.toString();
        }
        const idleEl = document.getElementById('idle-count');
        if (idleEl) idleEl.innerText = `Idle Villagers: ${counts[JobType.IDLE]}`;
    }
}
