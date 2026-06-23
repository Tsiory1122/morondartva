/**
 * Back-Office Admin Dashboard module for Morondartva-Store.
 * Handles dashboard statistics, product CRUD, video CRUD, and user manager.
 */

const Admin = {
    stats: null,
    users: [],
    products: [],
    videos: [],
    categories: [],
    
    // Base64 image cache for uploads
    productImageBase64: null,
    videoThumbnailBase64: null,

    async init() {
        const adminSection = document.getElementById('section-admin');
        if (!adminSection || adminSection.classList.contains('hidden')) return;

        // Verify user is admin
        if (!Auth.user || Auth.user.role !== 'admin') {
            adminSection.innerHTML = `
                <div class="container py-5 text-center">
                    <i class="fas fa-exclamation-triangle fa-3x text-red mb-3"></i>
                    <h2>Accès Non Autorisé</h2>
                    <p>Cet espace est réservé aux administrateurs de la plateforme.</p>
                    <a href="#home" class="btn btn-red btn-sm mt-3">Retour à l'accueil</a>
                </div>
            `;
            return;
        }

        // Set default tab
        this.switchTab('stats');
    },

    async loadStats() {
        const container = document.getElementById('admin-tab-stats');
        container.innerHTML = '<div class="text-center py-5"><div class="spinner"></div></div>';

        try {
            const stats = await API.get('/admin/stats');
            this.stats = stats;
            
            container.innerHTML = `
                <!-- Stats Cards -->
                <div class="grid grid-4 gap-3 mb-5">
                    <div class="card bg-dark-card p-4 rounded text-center border-glow">
                        <i class="fas fa-wallet fa-2x text-red mb-2"></i>
                        <h5 class="text-muted text-sm uppercase">Ventes Totales</h5>
                        <h2 class="mt-2 text-glow">Ar ${stats.total_sales.toLocaleString('fr-FR')}</h2>
                    </div>
                    <div class="card bg-dark-card p-4 rounded text-center border-glow" style="cursor:pointer" onclick="Admin.switchTab('orders')">
                        <i class="fas fa-shopping-bag fa-2x text-info mb-2"></i>
                        <h5 class="text-muted text-sm uppercase">Commandes</h5>
                        <h2 class="mt-2">${stats.total_orders}</h2>
                        ${stats.pending_orders > 0 ? `<span class="badge badge-warning mt-1">${stats.pending_orders} en attente</span>` : ''}
                    </div>
                    <div class="card bg-dark-card p-4 rounded text-center border-glow">
                        <i class="fas fa-users fa-2x text-success mb-2"></i>
                        <h5 class="text-muted text-sm uppercase">Utilisateurs</h5>
                        <h2 class="mt-2">${stats.total_users}</h2>
                    </div>
                    <div class="card bg-dark-card p-4 rounded text-center border-glow">
                        <i class="fas fa-film fa-2x text-gold mb-2"></i>
                        <h5 class="text-muted text-sm uppercase">Médias Publiés</h5>
                        <h2 class="mt-2">${stats.total_videos} Vidéos</h2>
                    </div>
                </div>

                <div class="row">
                    <!-- Recent Orders -->
                    <div class="col-md-6 mb-4">
                        <div class="card bg-dark-card p-4 rounded h-100 border">
                            <h4 class="mb-3"><i class="fas fa-shopping-cart text-red mr-2"></i>Dernières Commandes</h4>
                            <div class="table-responsive">
                                <table class="table text-sm">
                                    <thead>
                                        <tr>
                                            <th>ID</th>
                                            <th>Client</th>
                                            <th>Montant</th>
                                            <th>Statut</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${stats.recent_orders.map(o => {
                                            let badgeClass = 'badge-secondary';
                                            let badgeText = 'En attente';
                                            if (o.status === 'paid') { badgeClass = 'badge-success'; badgeText = 'Payée'; }
                                            else if (o.status === 'awaiting_validation') { badgeClass = 'badge-warning'; badgeText = 'À valider'; }
                                            else if (o.status === 'pending') { badgeClass = 'badge-secondary'; badgeText = 'En attente'; }
                                            return `
                                            <tr>
                                                <td>#${o.id}</td>
                                                <td>${o.user_name}</td>
                                                <td>Ar ${o.total_amount.toLocaleString('fr-FR')}</td>
                                                <td><span class="badge ${badgeClass}">${badgeText}</span></td>
                                            </tr>`;
                                        }).join('') || '<tr><td colspan="4" class="text-center text-muted">Aucune commande</td></tr>'}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <!-- Recent Payments -->
                    <div class="col-md-6 mb-4">
                        <div class="card bg-dark-card p-4 rounded h-100 border">
                            <h4 class="mb-3"><i class="fas fa-receipt text-success mr-2"></i>Paiements Récents</h4>
                            <div class="table-responsive">
                                <table class="table text-sm">
                                    <thead>
                                        <tr>
                                            <th>Transaction</th>
                                            <th>Méthode</th>
                                            <th>Montant</th>
                                            <th>Date</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${stats.recent_payments.map(p => `
                                            <tr>
                                                <td class="text-truncate" style="max-width: 120px;" title="${p.transaction_id}">${p.transaction_id}</td>
                                                <td><span class="badge bg-dark">${p.payment_method.toUpperCase()}</span></td>
                                                <td>Ar ${p.amount.toLocaleString('fr-FR')}</td>
                                                <td>${new Date(p.created_at).toLocaleDateString('fr-FR')}</td>
                                            </tr>
                                        `).join('') || '<tr><td colspan="4" class="text-center text-muted">Aucun paiement</td></tr>'}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row mt-3">
                    <!-- Popular Products -->
                    <div class="col-md-6 mb-4">
                        <div class="card bg-dark-card p-4 rounded border">
                            <h4 class="mb-3"><i class="fas fa-fire text-red mr-2"></i>Produits les Plus Vendus</h4>
                            <ul class="list-group list-group-flush bg-transparent">
                                ${stats.popular_products.map((p, idx) => `
                                    <li class="list-group-item bg-transparent d-flex justify-content-between align-items-center py-2 px-0 border-bottom">
                                        <span><strong>#${idx+1}</strong> ${p.name}</span>
                                        <span class="badge bg-red">${p.sales_qty || 0} ventes</span>
                                    </li>
                                `).join('') || '<li class="text-muted text-center py-3">Aucun classement</li>'}
                            </ul>
                        </div>
                    </div>

                    <!-- Popular Videos -->
                    <div class="col-md-6 mb-4">
                        <div class="card bg-dark-card p-4 rounded border">
                            <h4 class="mb-3"><i class="fas fa-star text-gold mr-2"></i>Vidéos Favorites</h4>
                            <ul class="list-group list-group-flush bg-transparent">
                                ${stats.popular_videos.map((v, idx) => `
                                    <li class="list-group-item bg-transparent d-flex justify-content-between align-items-center py-2 px-0 border-bottom">
                                        <span><strong>#${idx+1}</strong> ${v.title}</span>
                                        <span class="badge bg-gold text-dark">${v.favorites_count || 0} favoris</span>
                                    </li>
                                `).join('') || '<li class="text-muted text-center py-3">Aucun classement</li>'}
                            </ul>
                        </div>
                    </div>
                </div>
            `;
        } catch (e) {
            container.innerHTML = `<div class="text-danger text-center py-5">Erreur: ${e.message}</div>`;
        }
    },

    // PRODUCTS CRUD

    async loadProducts() {
        const container = document.getElementById('admin-products-list');
        container.innerHTML = '<div class="text-center py-5"><div class="spinner"></div></div>';

        try {
            const [prods, cats] = await Promise.all([
                API.get('/products'),
                API.get('/categories')
            ]);
            this.products = prods;
            this.categories = cats;

            // Render category select in product forms
            const formCatSelect = document.getElementById('admin-prod-category');
            if (formCatSelect) {
                const prodCats = cats.filter(c => c.type === 'product');
                formCatSelect.innerHTML = prodCats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
            }

            this.renderProductsList();
        } catch (e) {
            container.innerHTML = `<p class="text-danger">Erreur: ${e.message}</p>`;
        }
    },

    renderProductsList() {
        const container = document.getElementById('admin-products-list');
        if (!container) return;

        if (this.products.length === 0) {
            container.innerHTML = '<p class="text-muted py-3 text-center">Aucun produit en stock.</p>';
            return;
        }

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-dark align-middle">
                    <thead>
                        <tr>
                            <th>Image</th>
                            <th>Nom</th>
                            <th>Catégorie</th>
                            <th>Prix (Ar)</th>
                            <th>Stock</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.products.map(p => `
                            <tr>
                                <td><img src="${p.image_url || 'data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'><rect width=\'200\' height=\'200\' fill=\'%231a1a22\'/><text x=\'50%\' y=\'50%\' dominant-baseline=\'middle\' text-anchor=\'middle\' fill=\'%23555\' font-family=\'sans-serif\' font-size=\'14\'>Morondartva</text></svg>'}" alt="${p.name}" class="order-item-thumb" onerror="this.onerror=null; this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'><rect width=\'200\' height=\'200\' fill=\'%231a1a22\'/><text x=\'50%\' y=\'50%\' dominant-baseline=\'middle\' text-anchor=\'middle\' fill=\'%23555\' font-family=\'sans-serif\' font-size=\'14\'>Morondartva</text></svg>';'"></td>
                                <td><strong>${p.name}</strong></td>
                                <td>${p.category_name || 'Autre'}</td>
                                <td>Ar ${p.price.toLocaleString('fr-FR')}</td>
                                <td>
                                    <span class="badge ${p.stock > 10 ? 'badge-success' : p.stock > 0 ? 'badge-warning' : 'badge-danger'}">
                                        ${p.stock} pcs
                                    </span>
                                </td>
                                <td>
                                    <button type="button" class="btn btn-outline-info btn-xs mr-1" onclick="Admin.editProduct(${p.id})"><i class="fas fa-edit"></i></button>
                                    <button type="button" class="btn btn-outline-danger btn-xs" onclick="Admin.deleteProduct(${p.id})"><i class="fas fa-trash-alt"></i></button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async handleProductSubmit() {
        const id = document.getElementById('admin-prod-id').value;
        const name = document.getElementById('admin-prod-name').value.trim();
        const price = parseFloat(document.getElementById('admin-prod-price').value);
        const stock = parseInt(document.getElementById('admin-prod-stock').value);
        const category_id = document.getElementById('admin-prod-category').value;
        const description = document.getElementById('admin-prod-desc').value.trim();
        
        // Use default placeholders if no file or URL uploaded
        let image_url = document.getElementById('admin-prod-image-url').value.trim();
        if (!image_url && !this.productImageBase64 && !id) {
            image_url = 'data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'><rect width=\'200\' height=\'200\' fill=\'%231a1a22\'/><text x=\'50%\' y=\'50%\' dominant-baseline=\'middle\' text-anchor=\'middle\' fill=\'%23555\' font-family=\'sans-serif\' font-size=\'14\'>Morondartva</text></svg>'; // default placeholder
        }

        if (!name || price <= 0 || stock < 0) {
            Notify.show("Veuillez renseigner correctement les informations du produit.", 'warning');
            return;
        }

        const payload = {
            name,
            price,
            stock,
            category_id,
            description,
            image_url,
            image_base64: this.productImageBase64
        };

        try {
            if (id) {
                // Update
                await API.put(`/products/${id}`, payload);
                Notify.show("Produit mis à jour avec succès !", 'success');
            } else {
                // Create
                await API.post('/products', payload);
                Notify.show("Produit créé avec succès !", 'success');
            }

            this.resetProductForm();
            this.loadProducts();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    editProduct(id) {
        const prod = this.products.find(p => p.id === id);
        if (!prod) return;

        document.getElementById('admin-prod-title').textContent = "Modifier le Produit";
        document.getElementById('admin-prod-submit-text').textContent = "Mettre à jour";
        document.getElementById('admin-prod-id').value = prod.id;
        document.getElementById('admin-prod-name').value = prod.name;
        document.getElementById('admin-prod-price').value = prod.price;
        document.getElementById('admin-prod-stock').value = prod.stock;
        document.getElementById('admin-prod-category').value = prod.category_id || '';
        document.getElementById('admin-prod-desc').value = prod.description || '';
        document.getElementById('admin-prod-image-url').value = prod.image_url || '';
        document.getElementById('admin-prod-file').value = '';
        this.productImageBase64 = null;
        
        // Show preview
        const previewSrc = prod.image_url || null;
        this.setProductPreview(previewSrc);
        
        // Scroll to form
        document.getElementById('admin-prod-form-card').scrollIntoView({ behavior: 'smooth' });
    },

    async deleteProduct(id) {
        const ok = await Notify.confirm("Voulez-vous vraiment supprimer ce produit ? Cette action est irréversible.");
        if (!ok) return;
        try {
            await API.delete(`/products/${id}`);
            Notify.show("Produit supprimé !", 'success');
            this.loadProducts();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    resetProductForm() {
        document.getElementById('admin-prod-title').textContent = "Ajouter un Produit";
        document.getElementById('admin-prod-submit-text').textContent = "Enregistrer";
        document.getElementById('admin-prod-id').value = '';
        document.getElementById('admin-product-form').reset();
        this.productImageBase64 = null;
        document.getElementById('admin-prod-file').value = '';
        this.setProductPreview(null);
    },

    // VIDEOS CRUD

    async loadVideos() {
        const container = document.getElementById('admin-videos-list');
        container.innerHTML = '<div class="text-center py-5"><div class="spinner"></div></div>';

        try {
            const [vids, cats] = await Promise.all([
                API.get('/videos'),
                API.get('/categories')
            ]);
            this.videos = vids;
            this.categories = cats;

            // Render category select in video forms
            const formCatSelect = document.getElementById('admin-vid-category');
            if (formCatSelect) {
                const vidCats = cats.filter(c => c.type === 'video');
                formCatSelect.innerHTML = vidCats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
            }

            this.renderVideosList();
        } catch (e) {
            container.innerHTML = `<p class="text-danger">Erreur: ${e.message}</p>`;
        }
    },

    renderVideosList() {
        const container = document.getElementById('admin-videos-list');
        if (!container) return;

        if (this.videos.length === 0) {
            container.innerHTML = '<p class="text-muted py-3 text-center">Aucune vidéo enregistrée.</p>';
            return;
        }

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-dark align-middle">
                    <thead>
                        <tr>
                            <th>Miniature</th>
                            <th>Titre</th>
                            <th>Catégorie</th>
                            <th>Exclusive</th>
                            <th>Prix (Ar)</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.videos.map(v => `
                            <tr>
                                <td><img src="${v.thumbnail_url || 'data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'320\' height=\'180\' viewBox=\'0 0 320 180\'><rect width=\'320\' height=\'180\' fill=\'%231a1a22\'/><text x=\'50%\' y=\'50%\' dominant-baseline=\'middle\' text-anchor=\'middle\' fill=\'%23555\' font-family=\'sans-serif\' font-size=\'14\'>Morondartva</text></svg>'}" alt="${v.title}" class="order-item-thumb" onerror="this.onerror=null; this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'320\' height=\'180\' viewBox=\'0 0 320 180\'><rect width=\'320\' height=\'180\' fill=\'%231a1a22\'/><text x=\'50%\' y=\'50%\' dominant-baseline=\'middle\' text-anchor=\'middle\' fill=\'%23555\' font-family=\'sans-serif\' font-size=\'14\'>Morondartva</text></svg>';'"></td>
                                <td><strong>${v.title}</strong></td>
                                <td>${v.category_name || 'Autre'}</td>
                                <td>
                                    <span class="badge ${v.is_exclusive ? 'badge-exclusive' : 'badge-free'}">
                                        ${v.is_exclusive ? 'OUI (Premium)' : 'NON (Gratuit)'}
                                    </span>
                                </td>
                                <td>${v.price > 0 ? `Ar ${v.price.toLocaleString('fr-FR')}` : 'Gratuit'}</td>
                                <td>
                                    <button type="button" class="btn btn-outline-info btn-xs mr-1" onclick="Admin.editVideo(${v.id})"><i class="fas fa-edit"></i></button>
                                    <button type="button" class="btn btn-outline-danger btn-xs" onclick="Admin.deleteVideo(${v.id})"><i class="fas fa-trash-alt"></i></button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async handleVideoSubmit() {
        const id = document.getElementById('admin-vid-id').value;
        const title = document.getElementById('admin-vid-title-input').value.trim();
        const category_id = document.getElementById('admin-vid-category').value;
        const video_url = document.getElementById('admin-vid-url').value.trim();
        const is_exclusive = document.getElementById('admin-vid-exclusive').checked ? 1 : 0;
        const price = parseFloat(document.getElementById('admin-vid-price').value || 0.0);
        const description = document.getElementById('admin-vid-desc').value.trim();
        
        let thumbnail_url = document.getElementById('admin-vid-thumb-url').value.trim();
        if (!thumbnail_url && !this.videoThumbnailBase64 && !id) {
            thumbnail_url = 'data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'320\' height=\'180\' viewBox=\'0 0 320 180\'><rect width=\'320\' height=\'180\' fill=\'%231a1a22\'/><text x=\'50%\' y=\'50%\' dominant-baseline=\'middle\' text-anchor=\'middle\' fill=\'%23555\' font-family=\'sans-serif\' font-size=\'14\'>Morondartva</text></svg>'; // default placeholder
        }

        if (!title || !video_url) {
            Notify.show("Veuillez renseigner au moins le titre et l'URL de streaming.", 'warning');
            return;
        }

        const payload = {
            title,
            category_id,
            video_url,
            is_exclusive,
            price,
            description,
            thumbnail_url,
            thumbnail_base64: this.videoThumbnailBase64
        };

        try {
            if (id) {
                await API.put(`/videos/${id}`, payload);
                Notify.show("Vidéo mise à jour !", 'success');
            } else {
                await API.post('/videos', payload);
                Notify.show("Vidéo créée !", 'success');
            }

            this.resetVideoForm();
            this.loadVideos();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    editVideo(id) {
        const vid = this.videos.find(v => v.id === id);
        if (!vid) return;

        document.getElementById('admin-vid-form-title').textContent = "Modifier la Vidéo";
        document.getElementById('admin-vid-submit-text').textContent = "Mettre à jour";
        document.getElementById('admin-vid-id').value = vid.id;
        document.getElementById('admin-vid-title-input').value = vid.title;
        document.getElementById('admin-vid-category').value = vid.category_id || '';
        document.getElementById('admin-vid-url').value = vid.video_url;
        document.getElementById('admin-vid-exclusive').checked = !!vid.is_exclusive;
        document.getElementById('admin-vid-price').value = vid.price;
        document.getElementById('admin-vid-desc').value = vid.description || '';
        document.getElementById('admin-vid-thumb-url').value = vid.thumbnail_url || '';
        document.getElementById('admin-vid-file').value = '';
        this.videoThumbnailBase64 = null;
        
        // Show preview
        this.setVideoPreview(vid.thumbnail_url || null);
        
        // Scroll to form
        document.getElementById('admin-vid-form-card').scrollIntoView({ behavior: 'smooth' });
    },

    async deleteVideo(id) {
        const ok = await Notify.confirm("Voulez-vous vraiment supprimer cette vidéo ?");
        if (!ok) return;
        try {
            await API.delete(`/videos/${id}`);
            Notify.show("Vidéo supprimée !", 'success');
            this.loadVideos();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    resetVideoForm() {
        document.getElementById('admin-vid-form-title').textContent = "Publier une Vidéo";
        document.getElementById('admin-vid-submit-text').textContent = "Enregistrer";
        document.getElementById('admin-vid-id').value = '';
        document.getElementById('admin-video-form').reset();
        this.videoThumbnailBase64 = null;
        document.getElementById('admin-vid-file').value = '';
        this.setVideoPreview(null);
    },

    // USERS MANAGEMENT

    async loadUsers() {
        const container = document.getElementById('admin-users-list');
        container.innerHTML = '<div class="text-center py-5"><div class="spinner"></div></div>';

        try {
            const users = await API.get('/admin/users');
            this.users = users;
            this.renderUsersList();
        } catch (e) {
            container.innerHTML = `<p class="text-danger">Erreur: ${e.message}</p>`;
        }
    },

    renderUsersList() {
        const container = document.getElementById('admin-users-list');
        if (!container) return;

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-dark">
                    <thead>
                        <tr>
                            <th>Nom complet</th>
                            <th>Email</th>
                            <th>Rôle</th>
                            <th>Abonnement</th>
                            <th>Date inscription</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.users.map(u => `
                            <tr>
                                <td><strong>${u.fullname}</strong></td>
                                <td>${u.email}</td>
                                <td>
                                    <select id="role-select-${u.id}" class="form-control form-control-sm text-xs bg-dark inline-select" onchange="Admin.updateUserRole(${u.id}, this.value, document.getElementById('sub-select-${u.id}').value)">
                                        <option value="user" ${u.role === 'user' ? 'selected' : ''}>User</option>
                                        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
                                    </select>
                                </td>
                                <td>
                                    <select id="sub-select-${u.id}" class="form-control form-control-sm text-xs bg-dark inline-select" onchange="Admin.updateUserRole(${u.id}, document.getElementById('role-select-${u.id}').value, this.value)">
                                        <option value="free" ${u.subscription_status === 'free' ? 'selected' : ''}>Gratuit</option>
                                        <option value="premium" ${u.subscription_status === 'premium' ? 'selected' : ''}>Premium</option>
                                    </select>
                                </td>
                                <td class="text-muted text-xs">${new Date(u.created_at).toLocaleDateString('fr-FR')}</td>
                                <td>
                                    <button type="button" class="btn btn-outline-danger btn-xs" ${Auth.user && u.id == Auth.user.id ? 'disabled' : ''} onclick="Admin.deleteUser(${u.id})">
                                        <i class="fas fa-ban mr-1"></i> Bannir
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async updateUserRole(id, role, subStatus) {
        try {
            await API.put(`/admin/users/${id}`, {
                role: role,
                subscription_status: subStatus
            });
            Notify.show("Statut utilisateur mis à jour !", 'success');
            this.loadUsers();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    async deleteUser(id) {
        if (Auth.user && id == Auth.user.id) {
            Notify.show("Vous ne pouvez pas supprimer votre propre compte.", 'warning');
            return;
        }
        const ok = await Notify.confirm("Voulez-vous vraiment bannir et supprimer cet utilisateur ? Ses favoris et commandes seront également supprimés.");
        if (!ok) return;
        try {
            await API.delete(`/admin/users/${id}`);
            Notify.show("Utilisateur supprimé !", 'success');
            this.loadUsers();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    // ORDERS MANAGEMENT

    async loadOrders() {
        const container = document.getElementById('admin-orders-list');
        container.innerHTML = '<div class="text-center py-5"><div class="spinner"></div></div>';

        try {
            const orders = await API.get('/admin/orders/pending');
            this.renderOrdersList(orders);
        } catch (e) {
            container.innerHTML = `<p class="text-danger">Erreur: ${e.message}</p>`;
        }
    },

    renderOrdersList(orders) {
        const container = document.getElementById('admin-orders-list');
        if (!container) return;

        if (orders.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-check-circle fa-3x text-success mb-3"></i>
                    <p class="text-muted">Aucune commande en attente de validation.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-dark align-middle">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Client</th>
                            <th>Montant</th>
                            <th>Méthode</th>
                            <th>Statut</th>
                            <th>Date</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${orders.map(o => `
                            <tr>
                                <td><strong>#${o.id}</strong></td>
                                <td>${o.user_name}<br><span class="text-xs text-muted">${o.user_email}</span></td>
                                <td class="text-red font-bold">Ar ${o.total_amount.toLocaleString('fr-FR')}</td>
                                <td><span class="badge bg-dark">${o.payment_method.toUpperCase()}</span></td>
                                <td>
                                    <span class="badge ${o.status === 'awaiting_validation' ? 'badge-warning' : 'badge-secondary'}">
                                        ${o.status === 'awaiting_validation' ? 'En attente de validation' : 'En attente de paiement'}
                                    </span>
                                </td>
                                <td class="text-xs text-muted">${new Date(o.created_at).toLocaleDateString('fr-FR')}</td>
                                <td>
                                    ${o.status === 'awaiting_validation' ? `
                                        <button class="btn btn-success btn-sm" onclick="Admin.validateOrder(${o.id})">
                                            <i class="fas fa-check mr-1"></i> Valider le paiement
                                        </button>
                                    ` : `
                                        <span class="text-xs text-muted">En attente du client</span>
                                    `}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async validateOrder(orderId) {
        const ok = await Notify.confirm("Confirmer la validation du paiement pour cette commande ?");
        if (!ok) return;

        try {
            const res = await API.post(`/admin/orders/${orderId}/validate`, {});
            Notify.show(res.message || "Commande validée et marquée comme payée !", 'success');
            this.loadOrders();
        } catch (e) {
            Notify.show(e.message, 'error');
        }
    },

    // GENERAL FLOW

    switchTab(tab) {
        // Toggle tab buttons
        const tabBtns = document.querySelectorAll('.admin-tab-btn');
        tabBtns.forEach(btn => {
            if (btn.getAttribute('onclick').includes(tab)) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Toggle contents
        const contents = document.querySelectorAll('.admin-tab-content');
        contents.forEach(c => {
            if (c.id === `admin-tab-${tab}`) {
                c.classList.remove('hidden');
            } else {
                c.classList.add('hidden');
            }
        });

        // Load correct data
        if (tab === 'products') {
            this.initUploadZone();
            this.loadProducts();
        } else if (tab === 'stats') this.loadStats();
        else if (tab === 'videos') {
            this.initVideoUploadZone();
            this.loadVideos();
        } else if (tab === 'orders') this.loadOrders();
        else if (tab === 'users') this.loadUsers();
    },

    // Upload zone drag-and-drop
    initUploadZone() {
        const zone = document.getElementById('admin-prod-upload-zone');
        if (!zone) return;
        zone.addEventListener('dragover', e => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });
        zone.addEventListener('dragleave', () => {
            zone.classList.remove('drag-over');
        });
        zone.addEventListener('drop', e => {
            e.preventDefault();
            zone.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                const input = document.getElementById('admin-prod-file');
                const dt = new DataTransfer();
                dt.items.add(file);
                input.files = dt.files;
                this.readProductImage(input);
            }
        });
    },

    // Video upload zone drag-and-drop
    initVideoUploadZone() {
        const zone = document.getElementById('admin-vid-upload-zone');
        if (!zone) return;
        zone.addEventListener('dragover', e => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });
        zone.addEventListener('dragleave', () => {
            zone.classList.remove('drag-over');
        });
        zone.addEventListener('drop', e => {
            e.preventDefault();
            zone.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                const input = document.getElementById('admin-vid-file');
                const dt = new DataTransfer();
                dt.items.add(file);
                input.files = dt.files;
                this.readVideoThumbnail(input);
            }
        });
    },

    // Product preview helpers
    setProductPreview(src) {
        const img = document.getElementById('admin-prod-preview');
        const placeholder = document.getElementById('admin-prod-preview-placeholder');
        const clearBtn = document.getElementById('admin-prod-preview-clear');
        if (src) {
            img.src = src;
            img.classList.remove('hidden');
            placeholder.classList.add('hidden');
            clearBtn.classList.remove('hidden');
        } else {
            img.classList.add('hidden');
            placeholder.classList.remove('hidden');
            clearBtn.classList.add('hidden');
        }
    },

    clearProductPreview() {
        this.productImageBase64 = null;
        document.getElementById('admin-prod-file').value = '';
        this.setProductPreview(null);
    },

    previewProductUrl(url) {
        if (url && url.trim()) {
            document.getElementById('admin-prod-file').value = '';
            this.productImageBase64 = null;
            this.setProductPreview(url.trim());
        } else {
            this.clearProductPreview();
        }
    },

    // Video preview helpers
    setVideoPreview(src) {
        const img = document.getElementById('admin-vid-preview');
        const placeholder = document.getElementById('admin-vid-preview-placeholder');
        const clearBtn = document.getElementById('admin-vid-preview-clear');
        if (src) {
            img.src = src;
            img.classList.remove('hidden');
            placeholder.classList.add('hidden');
            clearBtn.classList.remove('hidden');
        } else {
            img.classList.add('hidden');
            placeholder.classList.remove('hidden');
            clearBtn.classList.add('hidden');
        }
    },

    clearVideoPreview() {
        this.videoThumbnailBase64 = null;
        this.setVideoPreview(null);
    },

    previewVideoUrl(url) {
        if (url && url.trim()) {
            this.setVideoPreview(url.trim());
        } else {
            this.clearVideoPreview();
        }
    },

    // File helpers
    async readProductImage(input) {
        if (input.files && input.files[0]) {
            try {
                this.productImageBase64 = await this.fileToBase64(input.files[0]);
                this.setProductPreview(this.productImageBase64);
            } catch (e) {
                console.error("Error reading product file:", e);
            }
        }
    },

    async readVideoThumbnail(input) {
        if (input.files && input.files[0]) {
            try {
                this.videoThumbnailBase64 = await this.fileToBase64(input.files[0]);
                this.setVideoPreview(this.videoThumbnailBase64);
            } catch (e) {
                console.error("Error reading video thumbnail file:", e);
            }
        }
    },

    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }
};
