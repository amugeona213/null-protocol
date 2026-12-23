// 화면에 쓰는 작은 그림들. 모두 24칸 위에 선으로 그린다
const I={
 pad:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 6.5h8v7.5H8zM9 17.5h1.5M13.5 17.5H15"/>',
 note:'<path d="M7.5 3H18a1 1 0 0 1 1 1v17H7.5A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3zM10 8h5.5M10 12h5.5M6 18h13"/>',
 map:'<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20"/>',
 talk:'<path d="M4 5h16v11.5h-9.5L6 20.5v-4H4zM8.5 9.5h7M8.5 12.5h4.5"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
 run:'<circle cx="15" cy="4.5" r="1.8"/><path d="M6.5 10l3.5-3 4 1.5-2.5 5 3.5 2.5-.5 5M11 14l-1.5 3-4.5.500M14.5 8.5l1.8 2.5 3.2.200"/>',
 gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/><circle cx="12" cy="12" r="6.6"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9.5a2.7 2.7 0 1 1 3.9 2.4c-.9.500-1.2 1-1.2 2M12 17v.2"/>',
 full:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 bolt:'<path d="M13 2.5L5 13.5h6l-1 8 8-11.5h-6z"/>',
 wrench:'<path d="M20 7.2a4.6 4.6 0 0 1-6.2 5.6L7 19.6a1.9 1.9 0 0 1-2.7-2.7l6.8-6.8A4.6 4.6 0 0 1 16.8 4l-2.7 2.7.6 2.6 2.6.6z"/>',
 print:'<path d="M7 19.5c1.5-2.5 1.5-5 1.5-7.5a3.5 3.5 0 0 1 7 0c0 3-.2 5.5-1.2 8.5M12 12c0 4-.5 6.5-2 9M4.7 15.5c.5-1.2.600-2.3.600-3.5A6.7 6.7 0 0 1 17.6 8.5M18.7 12c0 2.5-.1 4.5-.6 6.5"/>',
 person:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>',
 check:'<path d="M4.5 12.5l5 5L19.5 7"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V4H4v12h4"/>',
 leave:'<path d="M10 4H5v16h5M10 12h10M16 8l4 4-4 4"/>',
 kill:'<path d="M4 20l4.5-4.5M7 13L19 3c1.5 4.5-1 9.5-7.5 14.5z"/>',
 eat:'<path d="M3 9.5C6 4.5 18 4.5 21 9.5c-.8 7-4 10-9 10s-8.2-3-9-10zM3 9.5l3 3.5 3-3.5 3 3.5 3-3.5 3 3.5 3-3.5"/>',
 knock:'<path d="M5 3h10v18H5zM12 12v.2M18 8.5c1 1 1 6 0 7M20.5 6.5c2 2 2 9 0 11"/>',
 spray:'<path d="M7 9.5h7V21H7zM8.5 9.5V6h4v3.5M12.5 6.5H16M19 4v.2M19 7v.2M21.5 5.5v.2M21.5 9v.2"/>',
 form:'<path d="M4 11.5A8 8 0 0 1 18 7l2 2M20 4v5h-5M20 12.5A8 8 0 0 1 6 17l-2-2M4 20v-5h5"/>',
 sound:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9c1.5 1.5 1.5 4.5 0 6M18 6.5c3 3 3 8 0 11"/>',
 eye:'<path d="M2.5 12C6 6 18 6 21.5 12 18 18 6 18 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
 size:'<rect x="3" y="12" width="8" height="8" rx="1.5"/><path d="M8 8V4h12v12h-5M14.5 9.5L20 4"/>',
 go:'<path d="M4 12h15M13 6l6 6-6 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 log:'<path d="M5 3h10l4 4v14H5zM15 3v4h4M8.5 12h7M8.5 16h7"/>',
 cam:'<path d="M3 7l12-3 1.5 6-12 3zM17 6.5l4-1 .8 3-4 1M8 12.5V17H3M3 14.5v5"/>',
 star:'<path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.9 6.6 19.9l1.3-6-4.5-4.1 6-.7z"/>'};
export const ic=n=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[n]||''}</svg>`;
// 방독면을 쓴 얼굴. 도플갱어는 반쪽이 검은 점액으로 녹아 있다
export const mask=(c,dop)=>`<svg class="mask" viewBox="0 0 200 184" aria-hidden="true"><defs><clipPath id="mk"><path d="M100 0h100v184H100z"/></clipPath></defs>
<path d="M100 8C54 8 34 44 34 90c0 40 22 74 66 86 44-12 66-46 66-86 0-46-20-82-66-82z" fill="${c}"/><path clip-path="url(#mk)" d="M100 8C54 8 34 44 34 90c0 40 22 74 66 86 44-12 66-46 66-86 0-46-20-82-66-82z" fill="rgba(0,0,0,.3)"/><path d="M46 62c6-24 22-42 46-46" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="4" stroke-linecap="round"/>
<path d="M100 34c-34 0-50 22-50 48 0 34 20 64 50 76 30-12 50-42 50-76 0-26-16-48-50-48z" fill="#20282a"/><path d="M34 96l18-4M166 96l-18-4" stroke="#14191b" stroke-width="9"/>
<ellipse cx="77" cy="82" rx="20" ry="17" fill="#0d1213"/><ellipse cx="123" cy="82" rx="20" ry="17" fill="#0d1213"/><ellipse cx="77" cy="82" rx="15" ry="12.5" fill="#7fa79d"/><ellipse cx="123" cy="82" rx="15" ry="12.5" fill="#6a9086"/><path d="M67 80c2-6 7-8 12-8" stroke="#e3f3ee" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M113 80c2-6 7-8 12-8" stroke="#c4dcd5" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<circle cx="100" cy="128" r="23" fill="#39464a"/><circle cx="100" cy="128" r="17" fill="#161c1e"/><path d="M89 122h22M87 128h26M89 134h22" stroke="#4c5b5f" stroke-width="3" stroke-linecap="round"/>
${dop?'<path d="M100 3c58 0 80 40 76 92-1 14 5 26 3 42-1 9-9 9-10 0-1-7-6-6-8 4-3 18-3 37-11 37-7 0-6-18-11-18-4 0-5 16-13 18-9 3-16-3-26-3-6-24 4-40-2-62-4-18 6-30 2-50-3-20 3-38 0-60z" fill="#0b0607"/><path d="M122 20c26 8 38 34 38 66" stroke="#5a2a26" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M106 84c8-13 28-15 38-4-8 12-27 14-38 4z" fill="#e5452f"/><path d="M126 73v18" stroke="#1a0504" stroke-width="5" stroke-linecap="round"/><path d="M104 124c14 5 28 3 42-7-2 20-14 32-36 30-3-8-5-15-6-23z" fill="#3a0c0a"/><path d="M106 125l5 10 5-9 5 9 5-11 6 8 5-12" fill="none" stroke="#e8ddcc" stroke-width="3.5" stroke-linejoin="round"/>':''}</svg>`;
