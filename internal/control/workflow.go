package control

import "time"

func (c *Controller) Start(
	id string,
	name string,
) (*Workflow, error) {
	return c.start("", id, name)
}

func (c *Controller) StartForOwner(ownerID, id, name string) (*Workflow, error) {
	if ownerID == "" {
		return nil, ErrWorkflowNotFound
	}
	return c.start(ownerID, id, name)
}

func (c *Controller) start(ownerID, id, name string) (*Workflow, error) {
	c.mu.Lock()
	defer c.mu.Unlock()

	if workflow, exists := c.workflows[id]; exists {
		if ownerID != "" && workflow.OwnerID != ownerID {
			return nil, ErrWorkflowNotFound
		}
		return nil, ErrWorkflowExists
	}

	w := &Workflow{

		ID: id,

		OwnerID: ownerID,

		Name: name,

		Status: StatusRunning,

		CurrentStep: 0,

		CreatedAt: time.Now(),

		UpdatedAt: time.Now(),
	}

	c.workflows[id] = w

	return w, nil
}

func (c *Controller) Fail(id string) error {

	c.mu.Lock()
	defer c.mu.Unlock()

	w, ok := c.workflows[id]

	if !ok {
		return ErrWorkflowNotFound
	}

	w.Status = StatusFailed

	w.UpdatedAt = time.Now()

	return nil

}

func (c *Controller) Resume(id string) error {

	c.mu.Lock()
	defer c.mu.Unlock()

	w, ok := c.workflows[id]

	if !ok {
		return ErrWorkflowNotFound
	}

	w.Status = StatusRunning

	w.UpdatedAt = time.Now()

	return nil

}

func (c *Controller) ResumeForOwner(ownerID, id string) error {
	if ownerID == "" {
		return ErrWorkflowNotFound
	}

	c.mu.Lock()
	defer c.mu.Unlock()

	w, ok := c.workflows[id]
	if !ok || w.OwnerID != ownerID {
		return ErrWorkflowNotFound
	}

	w.Status = StatusRunning
	w.UpdatedAt = time.Now()
	return nil
}
